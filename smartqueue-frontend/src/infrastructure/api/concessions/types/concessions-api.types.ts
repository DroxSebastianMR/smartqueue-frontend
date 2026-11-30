
export interface ApiConcessionProduct {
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
