import { apiGet } from '@/infrastructure/api/client/axios.instance';

export type Cinema = { slug: string; name: string; city: string; district?: string; address: string; timeZone: string; status: string };
type Page = { data: Cinema[]; meta: { hasNextPage: boolean } };

export async function cinemasList() {
  const cinemas: Cinema[] = [];
  let page = 1;
  for (;;) {
    const response = await apiGet<Page>(`/admin/cinemas?page=${page}`);
    cinemas.push(...response.data);
    if (!response.meta.hasNextPage) return cinemas;
    page++;
  }
}
