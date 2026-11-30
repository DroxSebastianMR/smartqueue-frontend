import { Archive, Eye, EyeOff, Film, LayoutGrid, Pencil, Zap } from 'lucide-react';
import type { ReactNode } from 'react';
import { AdminStatusBadge } from './admin-status-badge';
import type { AdminMovie } from '@/features/admin/types/admin-movie.types';

type Props = {
  catalog?: boolean;
  movies: AdminMovie[];
  busySlug?: string;
  onPlacement: (movie: AdminMovie) => void;
  onArchive: (movie: AdminMovie) => void;
  onEdit: (movie: AdminMovie) => void;
  onPublish: (slug: string) => void;
  onUnpublish: (slug: string) => void;
};

const sectionLabels: Record<string, string> = { NOW_PLAYING: 'En cartelera', UPCOMING: 'Próximamente' };
const formats: Record<string, string> = { TWO_D: '2D', THREE_D: '3D', INFINITY_VISION: 'Infinity Vision' };
const dateFormat = new Intl.DateTimeFormat('es-PE', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const visibilityDate = new Intl.DateTimeFormat('es-PE', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'America/Lima' });

function RowAction({ label, onClick, disabled, children }: { label: string; onClick: () => void; disabled?: boolean; children: ReactNode }) {
  return <button type="button" title={label} aria-label={label} disabled={disabled} onClick={onClick}
    className="grid size-9 place-items-center rounded-lg text-slate-600 transition hover:bg-blue-50 hover:text-blue-800 focus-visible:outline-2 focus-visible:outline-blue-600 disabled:opacity-40 [&>svg]:size-4">{children}</button>;
}

export function AdminMoviesTable({ catalog = false, movies, busySlug, onPlacement, onArchive, onEdit, onPublish, onUnpublish }: Props) {
  if (!movies.length) return <div className="grid justify-items-center gap-2 px-5 py-12 text-center">
    <span className="grid size-10 place-items-center rounded-xl bg-slate-100 text-slate-600"><Film size={20} aria-hidden="true" /></span>
    <p className="font-semibold text-slate-800">No encontramos películas</p>
    <p className="text-sm text-slate-600">Prueba otra búsqueda o cambia los filtros.</p>
  </div>;

  return <table className="w-full text-left text-sm">
    <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
      <tr>
        <th scope="col" className="px-4 py-3 font-semibold sm:px-5">Película</th>
        <th scope="col" className="hidden px-3 py-3 font-semibold md:table-cell">Publicación</th>
        <th scope="col" className="hidden px-3 py-3 font-semibold xl:table-cell">Formatos</th>
        <th scope="col" className="hidden px-3 py-3 font-semibold xl:table-cell">Estreno</th>
        <th scope="col" className="px-3 py-3 text-right font-semibold sm:px-5"><span className="sr-only sm:not-sr-only">Acciones</span></th>
      </tr>
    </thead>
    <tbody className="divide-y divide-slate-100">
      {movies.map(movie => {
        const published = movie.publicationStatus === 'PUBLISHED';
        const archived = movie.publicationStatus === 'ARCHIVED';
        const busy = busySlug === movie.slug;
        const date = movie.releaseDate ? new Date(movie.releaseDate) : undefined;
        return <tr key={movie.slug} className="motion-safe:transition-colors hover:bg-slate-50/80 focus-within:bg-slate-50/80">
          <td className="w-full px-4 py-3 md:w-auto sm:px-5">
            <div className="flex items-start gap-3">
              <div className="relative grid h-16 w-11 shrink-0 place-items-center overflow-hidden rounded-md bg-slate-100 text-slate-400">
                <Film size={17} aria-hidden="true" />
                {movie.posterUrl && <img className="absolute inset-0 h-full w-full object-cover" src={movie.posterUrl} alt="" loading="lazy" onError={event => { event.currentTarget.hidden = true; }} />}
              </div>
              <div className="min-w-0">
                <p className="break-words font-semibold leading-snug text-slate-900">{movie.title}</p>
                <p className="mt-1 text-xs leading-5 text-slate-600">{[movie.genres.join(' · '), movie.durationMinutes ? `${movie.durationMinutes} min` : '', movie.ageRating].filter(Boolean).join(' · ')}</p>
                {movie.smartQueueEnabled && <span className="mt-1.5 inline-flex flex-wrap items-center gap-x-1.5 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-900">
                  <Zap size={13} aria-hidden="true" /> Alta demanda <span aria-hidden="true">·</span> <span>SmartQueue</span>
                </span>}
                <div className="mt-1 md:hidden"><AdminStatusBadge status={movie.publicationStatus} /></div>
              </div>
            </div>
          </td>
          <td className="hidden px-3 py-3 md:table-cell">
            <AdminStatusBadge status={movie.publicationStatus} />
            {catalog && movie.placements?.length ? (
              <ul className="mt-1 space-y-1 text-xs text-slate-600">{movie.placements.map(placement => <li key={placement.section}>
                <span className="font-medium">{sectionLabels[placement.section]}</span>
                {placement.startsAt && <span> · Desde {visibilityDate.format(new Date(placement.startsAt))}</span>}
                {placement.endsAt && <span> · Hasta {visibilityDate.format(new Date(Date.parse(placement.endsAt) - 1))}</span>}
              </li>)}</ul>
            ) : !!movie.sections.length && <p className="mt-1 text-xs text-slate-600">{movie.sections.map(section => sectionLabels[section] ?? section).join(' · ')}</p>}
          </td>
          <td className="hidden px-3 py-3 xl:table-cell">
            <div className="flex flex-wrap gap-1">{[...new Set(movie.versions.map(version => version.format))].map(format =>
              <span key={format} className="rounded-md bg-slate-100 px-2 py-1 text-xs font-medium text-slate-700">{formats[format] ?? format}</span>)}</div>
            {movie.versions.length === 0 && <span className="text-xs text-slate-500">Sin versiones</span>}
          </td>
          <td className="hidden px-3 py-3 xl:table-cell">
            <span className="whitespace-nowrap text-slate-700">{date && Number.isFinite(date.getTime()) ? dateFormat.format(date) : 'Por definir'}</span>
            {movie.presale && <p className="mt-1 text-xs font-medium text-blue-700">Preventa</p>}
          </td>
          <td className="px-2 py-3 sm:px-4">
            <div className="grid grid-cols-2 justify-items-end sm:flex sm:justify-end">
              {!catalog && <RowAction label={`Editar ${movie.title}`} onClick={() => onEdit(movie)}><Pencil /></RowAction>}
              {!catalog && !archived && <RowAction label={`${published ? 'Retirar' : 'Publicar'} ${movie.title}`} disabled={busy} onClick={() => published ? onUnpublish(movie.slug) : onPublish(movie.slug)}>{published ? <EyeOff /> : <Eye />}</RowAction>}
              {catalog && published && <button type="button" onClick={() => onPlacement(movie)} aria-label={`Gestionar ${movie.title} en cartelera`}
                className="col-span-2 inline-flex items-center gap-1.5 rounded-lg px-2 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-50 focus-visible:outline-2 focus-visible:outline-blue-600">
                <LayoutGrid size={15} aria-hidden="true" /> Gestionar
              </button>}
              {!catalog && !archived && <RowAction label={`Archivar ${movie.title}`} disabled={busy} onClick={() => onArchive(movie)}><Archive /></RowAction>}
            </div>
          </td>
        </tr>;
      })}
    </tbody>
  </table>;
}
