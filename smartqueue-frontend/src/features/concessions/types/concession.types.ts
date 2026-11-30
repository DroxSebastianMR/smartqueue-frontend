
export interface ConcessionProduct {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  category: string;
  imageUrl: string | null;
  priceCents: number;
  currency: string;
  featured: boolean;
}
