import { Injectable } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { PrismaService } from "@/common/prisma/prisma.service";
import { type Page } from "@/modules/catalog/dto/list-query.dto";
import { type ListConcessionsQueryDto } from "@/modules/concessions/dto/list-concessions.query.dto";

export interface ConcessionProductView {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  category: string;
  imageUrl: string | null;
  priceCents: number;
  currency: string;
  available: boolean;
  featured: boolean;
}

@Injectable()
export class ConcessionsService {
  constructor(private readonly db: PrismaService) {}

  categories() {
    return this.db.concessionProductCategory.findMany({
      where: { products: { some: { available: true } } },
      orderBy: { name: "asc" },
    });
  }

  async list(query: ListConcessionsQueryDto): Promise<Page<ConcessionProductView>> {
    const where: Prisma.ConcessionProductWhereInput = {
      available: true,
      ...(query.category ? { category: query.category } : {}),
      ...(query.featured === true ? { featured: true } : {}),
    };
    const [products, total] = await this.db.$transaction([
      this.db.concessionProduct.findMany({
        where,
        orderBy: [{ featured: "desc" }, { priority: "asc" }, { name: "asc" }, { id: "asc" }],
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
      this.db.concessionProduct.count({ where }),
    ], { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead });
    const data = products.map((product) => ({
      id: product.id,
      slug: product.slug,
      name: product.name,
      description: product.description,
      category: product.category,
      imageUrl: product.imageUrl,
      priceCents: product.priceCents,
      currency: product.currency,
      available: product.available,
      featured: product.featured,
    }));
    return { data, meta: { page: query.page, limit: query.limit, count: data.length, total, hasNextPage: query.page * query.limit < total } };
  }
}
