import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Armchair, ArrowRight, Building2, CalendarDays, MapPin, Plus, Search } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { cinemasList, type Cinema } from '@/features/admin/services/admin-cinemas.service';
import { PATHS } from '@/app/router/constants/paths';
import { AdminPageHeader, AdminStatCard } from '@/features/admin/components';
import { adminStyles } from '@/features/admin/constants/admin-styles';
import { apiGet, apiPost } from '@/infrastructure/api/client/axios.instance';
import { AdminShowtimeForm, type SchedulingRoom } from '@/features/admin/components/admin-showtime-form';
import { formatLabels, type ProjectionFormat } from '@/features/admin/services/admin-ticket-tariffs.service';

type Room = SchedulingRoom & { capacity: number };
type Showtime = { id: string; auditoriumId: string; movieSlug: string; movieTitle?: string; startsAt: string; endsAt: string; basePriceCents: number; currency: string; status: string };
type Page<T> = { data: T[]; meta: { hasNextPage: boolean; total: number } };
const statuses: Record<string, string> = {
  ACTIVE: 'Activa', CLOSED: 'Cerrada', MAINTENANCE: 'Mantenimiento',
  SCHEDULED: 'Programada', ON_SALE: 'En venta', SOLD_OUT: 'Agotada', CANCELLED: 'Cancelada', FINISHED: 'Finalizada',
};
const movieTitle = (slug: string) => slug.replaceAll('-', ' ').replace(/^./, letter => letter.toUpperCase());

export function AdminCinemaOperationsPage({ view }: { view: 'cinemas' | 'showtimes' }) {
  const listing = view === 'cinemas';
  const [params, setParams] = useSearchParams();
  const requestedCinema = params.get('sede');
  const cinemas = useQuery({ queryKey: ['admin', 'cinemas'], queryFn: cinemasList });
  const cinema = cinemas.data?.find(item => item.slug === requestedCinema) ?? cinemas.data?.[0];
  const zone = cinema?.timeZone || 'America/Lima';
  const today = new Intl.DateTimeFormat('sv-SE', { timeZone: zone }).format(new Date());
  const date = params.get('fecha') || today;
  const requestedPage = Number(params.get('page'));
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
  const setPage = (next: number) => setParams(previous => {
    const values = new URLSearchParams(previous);
    if (next > 1) values.set('page', String(next)); else values.delete('page');
    return values;
  });
  const [creating, setCreating] = useState(false);
  const [scheduling, setScheduling] = useState(false);
  const [venueSearch, setVenueSearch] = useState('');
  const auditoriumId = params.get('sala') ?? '';
  const client = useQueryClient();
  const showtimeAction = useMutation({
    mutationFn: ({ id, action }: { id: string; action: 'on-sale' | 'cancel' }) => apiPost(`/admin/showtimes/${encodeURIComponent(id)}/${action}`),
    onSuccess: async () => {
      await Promise.all([client.invalidateQueries({ queryKey: ['admin', 'showtimes'] }), client.invalidateQueries({ queryKey: ['admin', 'overview'] })]);
    },
  });
  const registration = useMutation({
    mutationFn: (input: Pick<Cinema, 'name' | 'slug' | 'city' | 'district' | 'address' | 'timeZone'>) =>
      apiPost<Cinema>('/admin/cinemas', input),
    onSuccess: async (registered) => {
      await Promise.all([
        client.invalidateQueries({ queryKey: ['admin', 'cinemas'] }),
        client.invalidateQueries({ queryKey: ['admin', 'overview'] }),
        client.invalidateQueries({ queryKey: ['cinemas'] }),
      ]);
      updateFilter('sede', registered.slug);
      setCreating(false);
    },
  });
  const rooms = useQuery({
    queryKey: ['admin', 'cinemas', cinema?.slug, 'rooms'],
    enabled: Boolean(cinema),
    queryFn: () => apiGet<Room[]>(`/admin/cinemas/${encodeURIComponent(cinema!.slug)}/auditoriums`),
  });
  const showtimes = useQuery({
    queryKey: ['admin', 'showtimes', cinema?.slug, date, auditoriumId, page],
    enabled: !listing && Boolean(cinema),
    queryFn: () => {
      const query = new URLSearchParams({ cinemaSlug: cinema!.slug, date, page: String(page) });
      if (auditoriumId) query.set('auditoriumId', auditoriumId);
      return apiGet<Page<Showtime>>(`/admin/showtimes?${query}`);
    },
  });
  const updateFilter = (name: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(name, value); else next.delete(name);
    if (name === 'sede') next.delete('sala');
    next.delete('page');
    setParams(next);
  };
  const time = new Intl.DateTimeFormat('es-PE', { timeZone: zone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  function register(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const value = (field: string) => String(fields.get(field) ?? '').trim();
    registration.mutate({
      name: value('name'), slug: value('slug'), city: value('city'), district: value('district') || undefined,
      address: value('address'), timeZone: 'America/Lima',
    });
  }

  return <div className={adminStyles.page}>
    <AdminPageHeader eyebrow="Gestión del cine" title={listing ? 'Cines y sedes' : 'Funciones y horarios'}
      description={listing ? 'Consulta las sedes, sus salas y la programación asociada.' : 'Consulta las proyecciones por sede, día y sala.'}
      actions={listing ? <button type="button" className={adminStyles.actionButton} aria-expanded={creating}
        onClick={() => { registration.reset(); setCreating(!creating); }} disabled={registration.isPending}><Plus size={16} /> Registrar cine</button>
        : <button type="button" className={adminStyles.actionButton} onClick={() => setScheduling(!scheduling)} disabled={!cinema || !rooms.data?.some(room => room.status === 'ACTIVE')} aria-expanded={scheduling}><Plus size={16} /> Programar función</button>} />
    {listing && <section className="grid gap-3 sm:grid-cols-3" aria-label="Resumen de sedes">
      <AdminStatCard label="Sedes registradas" icon={<Building2 />} value={cinemas.data?.length ?? '—'} />
      <AdminStatCard label="Sedes activas" icon={<Building2 />} tone="green" value={cinemas.data?.filter(item => item.status === 'ACTIVE').length ?? '—'} />
      <AdminStatCard label="Salas de la sede seleccionada" icon={<Armchair />} value={rooms.data?.length ?? '—'} detail={cinema?.name} />
    </section>}
    {listing && creating && <form onSubmit={register} className={`${adminStyles.panel} grid gap-4 p-5 sm:grid-cols-2`}>
      <h2 className="text-lg font-semibold sm:col-span-2">Registrar cine</h2>
      <label className="text-sm font-medium">Nombre<input name="name" required minLength={2} maxLength={120} className={adminStyles.field} /></label>
      <label className="text-sm font-medium">Identificador de la sede<input name="slug" required pattern="[a-z0-9]+(-[a-z0-9]+)*" placeholder="cinetrux-centro" className={adminStyles.field} /></label>
      <label className="text-sm font-medium">Ciudad<input name="city" required minLength={2} maxLength={80} className={adminStyles.field} /></label>
      <label className="text-sm font-medium">Distrito<input name="district" maxLength={80} className={adminStyles.field} /></label>
      <label className="text-sm font-medium sm:col-span-2">Dirección<input name="address" required minLength={2} maxLength={250} className={adminStyles.field} /></label>
      {registration.isError && <p role="alert" className="text-sm text-red-800 sm:col-span-2">{registration.error.message}</p>}
      <div className="flex gap-2 sm:col-span-2">
        <button type="submit" className={adminStyles.actionButton} disabled={registration.isPending}>{registration.isPending ? 'Guardando…' : 'Guardar sede'}</button>
        <button type="button" className="px-3 text-sm font-semibold text-slate-600" disabled={registration.isPending} onClick={() => setCreating(false)}>Cancelar</button>
      </div>
    </form>}
    {cinemas.isPending ? <p role="status">Cargando sedes…</p> : cinemas.isError ? (
      <div role="alert" className="text-sm text-red-800">No se pudieron cargar las sedes. <button type="button" className="underline" onClick={() => void cinemas.refetch()}>Reintentar</button></div>
    ) : !cinema ? <div className={`${adminStyles.panel} p-5`}>Todavía no hay sedes registradas.</div> : listing ? (
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.8fr)]">
        <section className={`${adminStyles.panel} p-5`} aria-label="Sedes">
          <h2 className="font-semibold">Directorio de sedes</h2>
          <label className="relative my-3 block"><span className="sr-only">Buscar sede</span><Search size={16} className="absolute left-3 top-3 text-slate-500" /><input className={`${adminStyles.field} mt-0 h-10 pl-9`} value={venueSearch} onChange={event => setVenueSearch(event.target.value)} placeholder="Buscar por nombre, ciudad o distrito" /></label>
          {!cinemas.data!.some(item => [item.name, item.city, item.district].join(' ').toLowerCase().includes(venueSearch.trim().toLowerCase())) && <p className="py-4 text-sm text-slate-600">No encontramos sedes con esa búsqueda.</p>}
          <ul className="space-y-2">{cinemas.data!.filter(item => [item.name, item.city, item.district].join(' ').toLowerCase().includes(venueSearch.trim().toLowerCase())).map(item => <li key={item.slug}>
            <button type="button" aria-pressed={item.slug === cinema.slug} onClick={() => updateFilter('sede', item.slug)}
              className={`flex w-full items-center gap-3 rounded-lg border p-3 text-left ${item.slug === cinema.slug ? 'border-blue-300 bg-blue-50' : 'border-slate-200 hover:bg-slate-50'}`}>
              <Building2 size={19} className="shrink-0 text-blue-700" /><span className="flex-1"><span className="block font-semibold">{item.name}</span><span className="text-sm text-slate-600">{[item.city, item.district].filter(Boolean).join(' · ')}</span></span>
              <span className={`rounded-full px-2 py-1 text-xs font-medium ${item.status === 'ACTIVE' ? 'bg-emerald-50 text-emerald-800' : 'bg-slate-100 text-slate-700'}`}>{statuses[item.status] ?? item.status}</span>
            </button>
          </li>)}</ul>
        </section>
        <section className={`${adminStyles.panel} self-start p-5`}>
          <header className="-mx-5 -mt-5 border-b border-slate-200 bg-blue-50/75 px-5 py-5"><h2 className="text-lg font-semibold">{cinema.name}</h2>
          <p className="mt-2 flex items-start gap-2 text-sm text-slate-700"><MapPin size={16} className="shrink-0 text-blue-700" />{cinema.address}</p></header>
          <h3 className="mt-5 font-semibold">Salas</h3>
          {rooms.isPending ? <p role="status" className="mt-2 text-sm text-slate-600">Cargando salas…</p> : rooms.isError ? <p role="alert" className="mt-2 text-sm text-red-800">No se pudieron cargar las salas.</p> : rooms.data?.length ? (
            <ul className="mt-2 divide-y divide-slate-100">{rooms.data.map(room => <li key={room.id} className="flex justify-between gap-3 py-3 text-sm"><Link className="font-medium text-blue-800 hover:underline" to={`${PATHS.ADMIN_CINEMA_ROOMS(cinema.slug)}?sala=${encodeURIComponent(room.id)}`}>{room.name}</Link><span className="text-right text-xs text-slate-600">{room.capacity} plazas · {room.supportedFormats.map(format => formatLabels[format as ProjectionFormat] ?? format).join(' / ')}</span></li>)}</ul>
          ) : <p className="mt-2 text-sm text-slate-600">Esta sede no tiene salas registradas.</p>}
          <div className="mt-4 flex flex-wrap items-center gap-4">
            <Link className={adminStyles.actionButton} to={PATHS.ADMIN_CINEMA_ROOMS(cinema.slug)}>Administrar salas y butacas <ArrowRight size={15} /></Link>
            <Link className="text-sm font-semibold text-blue-700 hover:underline" to={`${PATHS.ADMIN_SHOWTIMES}?sede=${encodeURIComponent(cinema.slug)}`}>Ver funciones</Link>
          </div>
        </section>
      </div>
    ) : (
      <>
      <section className={adminStyles.panel}>
        <div className="flex flex-wrap items-end gap-3 border-b border-slate-200 p-4">
          <label className="text-sm font-medium">Sede
            <select value={cinema.slug} onChange={event => updateFilter('sede', event.target.value)} className={`${adminStyles.field} block w-auto max-w-full`}>
              {cinemas.data!.map(item => <option key={item.slug} value={item.slug}>{item.name}</option>)}
            </select>
          </label>
          <label className="text-sm font-medium">Fecha de función
            <input type="date" value={date} onChange={event => updateFilter('fecha', event.target.value)} className={`${adminStyles.field} block w-auto`} />
          </label>
          <label className="text-sm font-medium">Sala
            <select value={auditoriumId} onChange={event => updateFilter('sala', event.target.value)} className={`${adminStyles.field} block w-auto`}><option value="">Todas las salas</option>
              {rooms.data?.map(room => <option key={room.id} value={room.id}>{room.name}</option>)}</select>
          </label>
          <Link className="ml-auto text-sm font-semibold text-blue-700 hover:underline" to={PATHS.ADMIN_TARIFFS}>Configurar tarifas</Link>
        </div>
        {scheduling && rooms.data && <div className="border-b border-slate-200 bg-slate-50 p-3 sm:p-4"><AdminShowtimeForm key={`${cinema.slug}:${date}:${auditoriumId}`} rooms={rooms.data} date={date} zone={zone} selectedRoom={auditoriumId} onClose={() => setScheduling(false)} /></div>}
        {showtimeAction.isError && <p role="alert" className="px-4 py-2 text-sm text-rose-800">{showtimeAction.error.message}</p>}
        {showtimes.isPending ? <p role="status" className="p-5 text-sm text-slate-600">Cargando funciones…</p> : showtimes.isError ? (
          <p role="alert" className="p-5 text-sm text-red-800">No se pudieron cargar las funciones. <button type="button" className="underline" onClick={() => void showtimes.refetch()}>Reintentar</button></p>
        ) : !showtimes.data?.data.length ? <p className="flex items-center gap-2 p-5 text-sm text-slate-600"><CalendarDays size={16} /> No hay funciones registradas para la sede y fecha seleccionadas.</p> : (
          <>
            <div className="overflow-x-auto"><table className="w-full min-w-[520px] text-left text-sm">
              <thead className="bg-slate-50 text-slate-600"><tr>{['Película', 'Sala', 'Horario', 'Precio base', 'Estado', 'Acciones'].map(label => <th className="px-4 py-3 font-semibold" scope="col" key={label}>{label}</th>)}</tr></thead>
              <tbody className="divide-y divide-slate-100">{showtimes.data.data.map(show => <tr key={show.id}>
                <td className="px-4 py-3 font-semibold">{show.movieTitle ?? movieTitle(show.movieSlug)}</td>
                <td className="px-4 py-3">{rooms.data?.find(room => room.id === show.auditoriumId)?.name ?? '—'}</td>
                <td className="px-4 py-3 whitespace-nowrap">{time.format(new Date(show.startsAt))}–{time.format(new Date(show.endsAt))}</td>
                <td className="px-4 py-3">{new Intl.NumberFormat('es-PE', { style: 'currency', currency: show.currency }).format(show.basePriceCents / 100)}</td>
                <td className="px-4 py-3">{statuses[show.status] ?? show.status}</td>
                <td className="px-4 py-3">{show.status === 'SCHEDULED' && new Date(show.startsAt).getTime() > Date.now() && <div className="flex gap-3">
                  <button type="button" className="font-semibold text-blue-700 hover:underline" disabled={showtimeAction.isPending} onClick={() => showtimeAction.mutate({ id: show.id, action: 'on-sale' })}>Abrir venta</button>
                  <button type="button" className="text-slate-600 hover:underline" disabled={showtimeAction.isPending} onClick={() => { if (window.confirm('¿Cancelar esta función programada?')) showtimeAction.mutate({ id: show.id, action: 'cancel' }); }}>Cancelar función</button>
                </div>}</td>
              </tr>)}</tbody>
            </table></div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 p-4 text-sm">
              <span>{showtimes.data.meta.total} funciones · Página {page}</span>
              <div className="flex gap-2">
                <button type="button" className="rounded-lg border border-slate-300 px-3 py-2 disabled:opacity-40" onClick={() => setPage(page - 1)} disabled={page === 1}>Anterior</button>
                <button type="button" className="rounded-lg border border-slate-300 px-3 py-2 disabled:opacity-40" onClick={() => setPage(page + 1)} disabled={!showtimes.data.meta.hasNextPage}>Siguiente</button>
              </div>
            </div>
          </>
        )}
      </section>
      </>
    )}
  </div>;
}
