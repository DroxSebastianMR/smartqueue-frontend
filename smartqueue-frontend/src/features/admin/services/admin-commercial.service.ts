import { apiClient, apiGet } from '@/infrastructure/api/client/axios.instance';

export type CommercialFilters = { from: string; through: string; cinemaId: string };
export type CommercialShowtime = {
  id: string; startsAt: string; status: string; cinemaId: string; cinema: string; room: string;
  film: string; format: string; sales: number; tickets: number; reserved: number; soldSeats: number;
  capacity: number; available: number | null; pendingOrders: number;
};
export type CommercialSnapshot = {
  observedAt: string;
  cinemas: { id: string; name: string }[];
  rows: CommercialShowtime[];
  buyers: number;
  revenue: { currency: string; cents: number }[];
};

export function commercialQuery(filters: CommercialFilters) {
  return {
    queryKey: ['admin', 'commercial', filters],
    queryFn: async () => (await apiClient.get<CommercialSnapshot>('/admin/commercial', {
      params: { ...filters, cinemaId: filters.cinemaId || undefined },
    })).data,
  };
}

export type ConcessionCategory = { code: string; name: string };
export type ConcessionInput = {
  name: string; description: string | null; imageUrl: string | null; category: string;
  priceCents: number; available: boolean; featured: boolean; priority: number;
};
export type AdminConcession = ConcessionInput & { id: string; currency: string };
const concessionsPath = '/admin/concessions';
export const adminConcessionsQuery = {
  queryKey: ['admin', 'concessions'],
  queryFn: () => apiGet<{ products: AdminConcession[]; categories: ConcessionCategory[] }>(concessionsPath),
};

export async function saveConcession(input: ConcessionInput, id?: string) {
  const path = `${concessionsPath}/products`;
  return (id ? await apiClient.put(`${path}/${encodeURIComponent(id)}`, input) : await apiClient.post(path, input)).data;
}

export async function saveConcessionCategory(name: string, code?: string) {
  const path = `${concessionsPath}/categories`;
  return (code ? await apiClient.put(`${path}/${encodeURIComponent(code)}`, { name }) : await apiClient.post(path, { name })).data;
}

export function commercialMoney(cents: number, currency = 'PEN') {
  return new Intl.NumberFormat('es-PE', { style: 'currency', currency }).format(cents / 100);
}
