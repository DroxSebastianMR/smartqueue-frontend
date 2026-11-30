import { Archive, Clapperboard, FilePenLine, Film } from 'lucide-react';
import { AdminStatCard } from './admin-stat-card';
import type { AdminCatalogFilter, MovieCatalogSection, MoviePublicationStatus } from '@/features/admin/types/admin-movie.types';

type Props = {
  total?: number;
  statusCounts: Partial<Record<MoviePublicationStatus, number>>;
  sectionCounts: Partial<Record<MovieCatalogSection, number>>;
  filter: AdminCatalogFilter;
  onFilterChange: (filter: AdminCatalogFilter) => void;
};

export function AdminCatalogMetrics({ total, statusCounts, sectionCounts, filter, onFilterChange }: Props) {
  const distribution = sectionCounts.NOW_PLAYING !== undefined && sectionCounts.UPCOMING !== undefined
    ? `${sectionCounts.NOW_PLAYING} en cartelera · ${sectionCounts.UPCOMING} próximos`
    : 'Consulta los títulos publicados';
  const cards = [
    { filter: 'ALL', label: 'Total en catálogo', value: total, detail: 'Todas las películas', icon: Clapperboard, tone: 'blue' },
    { filter: 'PUBLISHED', label: 'Publicadas', value: statusCounts.PUBLISHED, detail: distribution, icon: Film, tone: 'green' },
    { filter: 'DRAFT', label: 'Borradores', value: statusCounts.DRAFT, detail: 'Pendientes de publicación', icon: FilePenLine, tone: 'amber' },
    { filter: 'ARCHIVED', label: 'Archivadas', value: statusCounts.ARCHIVED, detail: 'Retiradas del catálogo', icon: Archive, tone: 'slate' },
  ] as const;

  return <section aria-label="Indicadores y filtros rápidos de películas" className="grid grid-cols-2 gap-3 xl:grid-cols-4">
    {cards.map(({ filter: view, icon: Icon, value, ...card }) => <AdminStatCard
      key={view} {...card} icon={<Icon />} value={value ?? '—'} selected={filter === view}
      onSelect={() => onFilterChange(view)}
    />)}
  </section>;
}
