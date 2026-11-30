import { randomUUID } from "node:crypto";
import { BadRequestException, ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { PrismaService } from "@/common/prisma/prisma.service";
import { SaveConcessionCategoryDto, SaveConcessionProductDto } from "../dto/manage-concession.dto";

@Injectable()
export class AdminConcessionsService {
  constructor(private readonly db: PrismaService) {}

  async catalog() {
    const [products, categories] = await Promise.all([
      this.db.concessionProduct.findMany({ orderBy: [{ priority: "asc" }, { name: "asc" }] }),
      this.db.concessionProductCategory.findMany({ orderBy: { name: "asc" } }),
    ]);
    return { products, categories };
  }

  async saveCategory(input: SaveConcessionCategoryDto, code?: string) {
    try {
      return code
        ? await this.db.concessionProductCategory.update({ where: { code }, data: input })
        : await this.db.concessionProductCategory.create({ data: { code: randomUUID(), ...input } });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === "P2002") throw new ConflictException("Ya existe una categoría con ese nombre");
        if (error.code === "P2025") throw new NotFoundException("La categoría ya no existe");
      }
      throw error;
    }
  }

  async saveProduct(input: SaveConcessionProductDto, id?: string) {
    const data = { ...input, description: input.description || null, imageUrl: input.imageUrl || null };
    try {
      return id
        ? await this.db.concessionProduct.update({ where: { id }, data })
        : await this.db.concessionProduct.create({ data: { ...data, slug: randomUUID() } });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === "P2003") throw new BadRequestException("Selecciona una categoría válida");
        if (error.code === "P2025") throw new NotFoundException("El producto ya no existe");
      }
      throw error;
    }
  }
}
