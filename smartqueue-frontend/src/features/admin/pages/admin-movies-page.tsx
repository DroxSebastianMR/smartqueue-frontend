import { CalendarDays, Download, Film, Plus, Ticket } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';

import { PATHS } from '@/app/router/constants/paths';
import { Button } from '@/components/ui/button';
import {
  AdminCatalogMetrics,
  AdminCatalogToolbar,
  AdminMovieForm,
  AdminMoviesTable,
  AdminPageHeader,
  AdminStatCard,
} from '@/features/admin/components';
import { AdminMoviePlacement } from '@/features/admin/components/admin-movie-placement';
import { adminStyles } from '@/features/admin/constants/admin-styles';
import { useAdminMovies } from '@/features/admin/hooks/use-admin-movies';
import type {
  AdminCatalogFilter,
  AdminMovie,
  AdminMoviesQuery,
  CreateAdminMovieInput,
  MovieCatalogSection,
  MoviePublicationStatus,
} from '@/features/admin/types/admin-movie.types';

function statusFrom(filter: AdminCatalogFilter): MoviePublicationStatus | undefined {
  return ['DRAFT', 'PUBLISHED', 'ARCHIVED'].includes(filter) ? filter as MoviePublicationStatus : undefined;
}

function sectionFrom(filter: AdminCatalogFilter): MovieCatalogSection | undefined {
  return filter === 'NOW_PLAYING' || filter === 'UPCOMING' ? filter : undefined;
}

function filterFrom(value: string | null): AdminCatalogFilter {
  return value === 'NOW_PLAYING' || value === 'UPCOMING' || value === 'PRESALE' || value === 'DRAFT' || value === 'ARCHIVED' || value === 'PUBLISHED' ? value : 'ALL';
}

export function AdminMoviesPage() {
  const [params, setParams] = useSearchParams();
  const catalog = params.get('tab') === 'publicacion';
  const [search, setSearch] = useState('');
  const pageParam = Number(params.get('page'));
  const page = Number.isSafeInteger(pageParam) && pageParam > 0 ? pageParam : 1;
  const setPage = (next: number) => setParams(previous => {
    const values = new URLSearchParams(previous);
    if (next > 1) values.set('page', String(next)); else values.delete('page');
    return values;
  });
  const creating = !catalog && params.get('create') === '1';
  const setCreating = (open: boolean) => setParams(previous => {
    const next = new URLSearchParams(previous);
    if (open) next.set('create', '1'); else next.delete('create');
    return next;
  });
  const [placement, setPlacement] = useState<AdminMovie>();
  const [editing, setEditing] = useState<AdminMovie>();
  const [format, setFormat] = useState('');
  const [ageRating, setAgeRating] = useState('');
  const requestedView = filterFrom(params.get('view'));
  const showPresales = requestedView === 'PRESALE';
  const filter = catalog ? sectionFrom(requestedView) ?? (showPresales ? 'PRESALE' : 'PUBLISHED') : requestedView;
  const query = useMemo<AdminMoviesQuery>(() => ({ page, search, status: catalog ? 'PUBLISHED' : statusFrom(filter), section: sectionFrom(filter), presale: catalog && showPresales, format, ageRating }), [page, search, filter, format, ageRating, catalog, showPresales]);
  const { movies, total, statusCounts, sectionCounts, presaleCount, create, update, archive, publish, unpublish } = useAdminMovies(query, catalog);
  const meta = movies.data?.meta;
  const visibleMovies = movies.data?.data ?? [];
  const busySlug = publish.isPending ? publish.variables : unpublish.isPending ? unpublish.variables : archive.isPending ? archive.variables : undefined;

  const changeFilter = (next: AdminCatalogFilter) => {
    const values = new URLSearchParams(catalog ? { tab: 'publicacion' } : {});
    if (next !== 'ALL') values.set('view', next);
    setParams(values);
  };
  const changeSearch = (next: string) => { setSearch(next); setPage(1); };
  const save = async (input: CreateAdminMovieInput) => { await create.mutateAsync(input); setParams({}); };
  const exportCatalog = () => {
    const rows = visibleMovies.map((movie) => [movie.title, movie.slug, movie.publicationStatus, movie.sections.join(' | '), movie.releaseDate ?? '', movie.versions.map((version) => version.format).join(' | ')]);
    const csv = [['Título', 'Slug', 'Estado', 'Ubicación', 'Estreno', 'Formatos'], ...rows].map((row) => row.map((value) => `"${String(value).replaceAll('"', '""')}"`).join(',')).join('\n');
    const anchor = document.createElement('a');
    anchor.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    anchor.download = 'catalogo-cinetrux.csv';
    anchor.click();
    URL.revokeObjectURL(anchor.href);
  };

  return <div className={adminStyles.page}>
    <AdminPageHeader eyebrow="Gestión del cine" title="Cartelera" description={catalog ? 'Organiza los títulos publicados y programa su vigencia en la cartelera pública.' : 'Registra y prepara las películas antes de ubicarlas en la cartelera pública.'} actions={<div className="flex flex-wrap items-center gap-2"><Button variant="outline" className={adminStyles.secondaryButton} disabled={!visibleMovies.length} onClick={exportCatalog} title="Exportar la página actual"><Download className="size-4" />Exportar CSV</Button>{!catalog && <button type="button" onClick={() => setCreating(true)} className={adminStyles.actionButton}><Plus className="size-4" />Registrar película</button>}</div>} />
    <nav aria-label="Vistas de Cartelera" className="flex gap-2 border-b border-slate-200">
      {[{ label: 'Catálogo de películas', to: PATHS.ADMIN_CATALOG, active: !catalog }, { label: 'Gestión de cartelera', to: `${PATHS.ADMIN_CATALOG}?tab=publicacion`, active: catalog }].map(tab =>
        <Link key={tab.to} to={tab.to} aria-current={tab.active ? 'page' : undefined}
          onClick={() => { setSearch(''); setFormat(''); setAgeRating(''); }}
          className={`border-b-2 px-3 py-3 text-sm font-semibold ${tab.active ? 'border-blue-600 text-blue-700' : 'border-transparent text-slate-600 hover:text-blue-700'}`}>{tab.label}</Link>)}
    </nav>
    {!catalog && <AdminCatalogMetrics total={total} statusCounts={statusCounts} sectionCounts={sectionCounts} filter={filter} onFilterChange={changeFilter} />}
    {catalog && <section className="grid gap-3 sm:grid-cols-3" aria-label="Resumen de cartelera">
      <AdminStatCard label="En cartelera" icon={<Film />} value={sectionCounts.NOW_PLAYING ?? '—'} selected={filter === 'NOW_PLAYING'} onSelect={() => changeFilter('NOW_PLAYING')} />
      <AdminStatCard label="Próximos estrenos" icon={<CalendarDays />} value={sectionCounts.UPCOMING ?? '—'} selected={filter === 'UPCOMING'} onSelect={() => changeFilter('UPCOMING')} />
      <AdminStatCard label="Preventas" icon={<Ticket />} value={presaleCount ?? '—'} selected={filter === 'PRESALE'} onSelect={() => changeFilter('PRESALE')} />
    </section>}
    {(publish.isError || unpublish.isError || archive.isError) && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{(archive.error ?? publish.error ?? unpublish.error)?.message}</p>}
    {create.isError && <p role="alert" className="rounded-xl border border-rose-400/20 bg-rose-400/10 p-3 text-sm text-rose-800">No se pudo crear el borrador. Revisa los campos o la conexión con el backend.</p>}
    <section className={adminStyles.panel} aria-labelledby="catalog-title">
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 pt-4 sm:px-5">
        <h2 id="catalog-title" className="text-base font-semibold text-slate-900">{catalog ? 'Títulos publicados' : 'Catálogo de películas'}</h2>
        {meta && <p className="text-sm tabular-nums text-slate-600" aria-live="polite">{meta.total} {meta.total === 1 ? 'resultado' : 'resultados'}</p>}
      </div>
      <AdminCatalogToolbar catalog={catalog} filter={filter} search={search} onFilterChange={changeFilter} onSearchChange={changeSearch} format={format} ageRating={ageRating} onFormatChange={value => { setFormat(value); setPage(1); }} onAgeRatingChange={value => { setAgeRating(value); setPage(1); }} />
      {movies.isPending ? (
        <p role="status" className="px-5 py-10 text-center text-sm text-slate-600">Cargando películas…</p>
      ) : movies.isError ? (
        <div role="alert" className="grid justify-items-center gap-3 px-5 py-10 text-sm text-rose-800">
          <p>No se pudo cargar el catálogo.</p>
          <Button variant="outline" className={adminStyles.secondaryButton} onClick={() => void movies.refetch()}>Reintentar</Button>
        </div>
      ) : (
        <>
          <AdminMoviesTable movies={visibleMovies} busySlug={busySlug} catalog={catalog} onEdit={setEditing} onPlacement={setPlacement}
            onArchive={movie => { if (window.confirm(`¿Archivar «${movie.title}»?`)) archive.mutate(movie.slug); }}
            onPublish={slug => publish.mutate(slug)} onUnpublish={slug => unpublish.mutate(slug)} />
          {meta && (meta.totalPages > 1 || page > 1) && <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 px-4 py-3 sm:px-5">
            <p className="text-xs tabular-nums text-slate-600">Página {meta.page} de {Math.max(1, meta.totalPages)}</p>
            <div className="flex gap-2">
              <Button variant="outline" className={adminStyles.secondaryButton} disabled={page <= 1} onClick={() => setPage(page - 1)}>Anterior</Button>
              <Button variant="outline" className={adminStyles.secondaryButton} disabled={!meta.hasNextPage} onClick={() => setPage(page + 1)}>Siguiente</Button>
            </div>
          </footer>}
        </>
      )}
    </section>
    {placement && <AdminMoviePlacement key={placement.slug} movie={placement} onClose={() => setPlacement(undefined)} />}
    {editing && <AdminMovieForm key={editing.slug} movie={editing} saving={update.isPending} onClose={() => setEditing(undefined)} onSubmit={async input => { await update.mutateAsync(input); setEditing(undefined); }} />}
    {creating && !editing && <AdminMovieForm saving={create.isPending} onClose={() => setCreating(false)} onSubmit={save} />}
  </div>;
}
