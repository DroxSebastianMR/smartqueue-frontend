import { apiClient, apiGet } from '@/infrastructure/api/client/axios.instance';

export const formatLabels = { TWO_D: '2D', THREE_D: '3D', INFINITY_VISION: 'Infinity Vision' };
export type ProjectionFormat = keyof typeof formatLabels;
export const formatPriceFields = { TWO_D: 'twoDCents', THREE_D: 'threeDCents', INFINITY_VISION: 'infinityCents' } as const;
export type Tariffs = { twoDCents: number; threeDCents: number; infinityCents: number; childPercent: number; seniorPercent: number };
export const tariffsQuery = { queryKey: ['admin', 'ticket-tariffs'], queryFn: () => apiGet<Tariffs>('/admin/ticket-tariffs') };
export async function saveTariffs(input: Tariffs) {
  return (await apiClient.put<Tariffs>('/admin/ticket-tariffs', input)).data;
}
export const soles = new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN' });

export type CustomCategoryInput = { label: string; description: string; percent: number; formats: ProjectionFormat[]; enabled: boolean };
export type CustomCategory = CustomCategoryInput & { id: string };
const categoriesPath = '/admin/ticket-tariffs/categories';
export const categoriesQuery = { queryKey: [...tariffsQuery.queryKey, 'categories'], queryFn: () => apiGet<CustomCategory[]>(categoriesPath) };
export async function saveCategory(input: CustomCategoryInput, id?: string) {
  return id
    ? (await apiClient.put<CustomCategory>(`${categoriesPath}/${encodeURIComponent(id)}`, input)).data
    : (await apiClient.post<CustomCategory>(categoriesPath, input)).data;
}
