import { useQuery } from '@tanstack/react-query';

import { concessionsService } from '@/infrastructure/api/concessions/services/concessions.service';

export const useConcessionCategories = () =>
  useQuery({ queryKey: ['concessions', 'categories'], queryFn: concessionsService.categories });

export const useConcessionsCatalog = (category?: string, page = 1) =>
  useQuery({ queryKey: ['concessions', 'catalog', category ?? 'all', page], queryFn: () => concessionsService.catalog(category, page) });
