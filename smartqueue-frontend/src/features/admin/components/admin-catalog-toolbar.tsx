import { Search, SlidersHorizontal, X } from 'lucide-react';
import { useId, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { adminStyles } from '@/features/admin/constants/admin-styles';
import type { AdminCatalogFilter } from '@/features/admin/types/admin-movie.types';

const tabs = [
  { key: 'ALL', label: 'Todas' },
  { key: 'PUBLISHED', label: 'Publicadas' },
  { key: 'NOW_PLAYING', label: 'En cartelera' },
  { key: 'UPCOMING', label: 'Próximamente' },
  { key: 'PRESALE', label: 'Preventas' },
  { key: 'DRAFT', label: 'Borradores' },
  { key: 'ARCHIVED', label: 'Archivadas' },
] as const;

type Props = {
  catalog?: boolean;
  filter: AdminCatalogFilter;
  search: string;
  onFilterChange: (filter: AdminCatalogFilter) => void;
  onSearchChange: (value: string) => void;
  format: string;
  ageRating: string;
  onFormatChange: (value: string) => void;
  onAgeRatingChange: (value: string) => void;
};

export function AdminCatalogToolbar({ catalog = false, filter, search, onFilterChange, onSearchChange, format, ageRating, onFormatChange, onAgeRatingChange }: Props) {
  const [expanded, setExpanded] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
  const filtersId = useId();
  const activeFilters = Number(Boolean(format)) + Number(Boolean(ageRating));

  return <div className="border-b border-slate-200">
    <div className="flex flex-wrap items-center gap-3 px-4 py-3 sm:px-5">
      <label className="relative min-w-40 flex-1 sm:max-w-sm">
        <span className="sr-only">Buscar película por título o slug</span>
        <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-500" />
        <input ref={searchRef} value={search} onChange={event => onSearchChange(event.target.value)} placeholder="Buscar por título o slug" className={`${adminStyles.field} mt-0 h-10 pl-9 pr-9`} />
        {search && <button type="button" aria-label="Limpiar búsqueda" className="absolute right-1 top-1 grid size-8 place-items-center rounded-md text-slate-600 hover:bg-slate-100"
          onClick={() => { onSearchChange(''); searchRef.current?.focus(); }}><X size={16} /></button>}
      </label>
      <Button type="button" variant="outline" className={`${adminStyles.secondaryButton} sm:ml-auto`} aria-expanded={expanded} aria-controls={filtersId}
        onClick={() => setExpanded(current => !current)}>
        <SlidersHorizontal size={16} /> Filtros{activeFilters > 0 && <span className="rounded-full bg-blue-100 px-1.5 text-xs text-blue-800">{activeFilters}</span>}
      </Button>
    </div>
    <div id={filtersId} hidden={!expanded}>
      <div className="grid gap-3 border-t border-slate-100 px-4 py-3 sm:grid-cols-2 sm:px-5">
        <label className="text-sm font-medium text-slate-700">Formato
          <select value={format} onChange={event => onFormatChange(event.target.value)} className={`${adminStyles.field} h-10`}>
            <option value="">Todos los formatos</option><option value="TWO_D">2D</option><option value="THREE_D">3D</option><option value="INFINITY_VISION">Infinity Vision</option>
          </select>
        </label>
        <label className="text-sm font-medium text-slate-700">Clasificación
          <input value={ageRating} onChange={event => onAgeRatingChange(event.target.value)} placeholder="Ej. PG-13" className={`${adminStyles.field} h-10`} />
        </label>
        {activeFilters > 0 && <button type="button" className="justify-self-start text-sm font-semibold text-blue-700 hover:underline"
          onClick={() => { onFormatChange(''); onAgeRatingChange(''); }}>Limpiar filtros</button>}
      </div>
    </div>
    <div role="group" aria-label="Vistas del catálogo" className="flex flex-wrap gap-1 px-4 pb-3 sm:px-5">
      {tabs.filter(tab => catalog ? ['PUBLISHED', 'NOW_PLAYING', 'UPCOMING', 'PRESALE'].includes(tab.key) : !['NOW_PLAYING', 'UPCOMING', 'PRESALE'].includes(tab.key)).map(tab => <button key={tab.key} type="button" aria-pressed={filter === tab.key} onClick={() => onFilterChange(tab.key)}
        className={`rounded-lg px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-blue-600 ${filter === tab.key ? 'bg-blue-50 font-semibold text-blue-800' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'}`}>
        {tab.label}
      </button>)}
    </div>
  </div>;
}
