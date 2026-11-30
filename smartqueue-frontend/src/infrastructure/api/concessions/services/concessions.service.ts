import { apiClient } from '@/infrastructure/api/client/axios.instance';
import { API_ENDPOINTS } from '@/infrastructure/api/endpoints';
import { mapConcessionProduct } from '@/infrastructure/api/concessions/mappers/concessions.mapper';
import type { ApiConcessionProduct } from '@/infrastructure/api/concessions/types/concessions-api.types';
import type { ApiPage } from '@/infrastructure/api/home/types/home-api.types';

export const concessionsService = {
  async categories() {
    const { data } = await apiClient.get<{ code: string; name: string }[]>('/concessions/categories');
    return data;
  },
  async catalog(category?: string, page = 1) {
    const { data } = await apiClient.get<ApiPage<ApiConcessionProduct>>(API_ENDPOINTS.CONCESSIONS.CATALOG, {
      params: { page, limit: 10, ...(category ? { category } : {}) },
    });
    return { ...data, data: data.data.map(mapConcessionProduct) };
  },
};
