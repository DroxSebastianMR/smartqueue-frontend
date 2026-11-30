import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Armchair, Building2, CalendarDays, Activity, Clapperboard, Clock, Coins, Film, Popcorn, Ticket } from 'lucide-react';
import { Link } from 'react-router-dom';
import { AdminStatCard } from '@/features/admin/components/admin-stat-card';
import { useAdminSection } from '@/layouts/admin/use-admin-section';
import { PATHS } from '@/app/router/constants/paths';
import { apiClient } from '@/infrastructure/api/client/axios.instance';

interface Overview {
  cinemas: { id: string; name: string }[];
  metrics: {
    movies: number; cinemas: number; rooms: number; showtimes: number; issued: number;
    reserved: number; products: number | null; occupancy: number | null;
  };
  revenue: { currency: string; cents: number }[];
  weekly: { date: string; count: number }[];
  upcoming: { id: string; movie: string; cinema: string; room: string; startsAt: string; status: string }[];
  services: { api: boolean; database: boolean; ml: 'available' | 'degraded' | 'unavailable' };
}

const lima = 'America/Lima';
const currentDate = new Intl.DateTimeFormat('sv-SE', { timeZone: lima });
const displayDate = new Intl.DateTimeFormat('es-PE', { timeZone: lima, day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
const dayLabel = new Intl.DateTimeFormat('es-PE', { timeZone: lima, weekday: 'short', day: 'numeric' });
const number = new Intl.NumberFormat('es-PE');
const percent = new Intl.NumberFormat('es-PE', { style: 'percent', maximumFractionDigits: 1 });
const statusLabels: Record<string, string> = { SCHEDULED: 'Programada', ON_SALE: 'En venta', SOLD_OUT: 'Agotada' };
const panel = 'rounded-xl border border-slate-200 bg-white shadow-sm';

export function AdminOverviewPage() {
  const servicesSection = useAdminSection('estado-de-servicios');
  const [cinemaId, setCinemaId] = useState('');
  const [date, setDate] = useState(() => currentDate.format(new Date()));
  const overview = useQuery({
    queryKey: ['admin', 'overview', cinemaId, date],
    queryFn: async ({ signal }) => (await apiClient.get<Overview>('/admin/overview', { params: { cinemaId: cinemaId || undefined, date }, signal })).data,
    placeholderData: previous => previous,
  });
  const data = overview.data;
  const metrics = data?.metrics;
  const max = Math.max(1, ...data?.weekly.map(day => day.count) ?? []);
  const amount = data?.revenue.length
    ? data.revenue.map(row => new Intl.NumberFormat('es-PE', { style: 'currency', currency: row.currency }).format(row.cents / 100)).join(' · ')
    : 'S/ 0.00';

  return <div className="mx-auto max-w-[1500px] space-y-5 px-4 py-6 sm:px-6 lg:px-8">
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div><h1 className="text-3xl font-bold tracking-tight">Resumen general</h1><p className="mt-1 text-sm text-[#64748B]">Programación, reservas y servicios de CineTrux.</p></div>
      <div className="flex flex-wrap items-end gap-2">
        <label className="grid gap-1 text-xs font-medium text-slate-600">Sede
          <select value={cinemaId} onChange={event => setCinemaId(event.target.value)} className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm">
            <option value="">Todas las sedes</option>
            {data?.cinemas.map(cinema => <option key={cinema.id} value={cinema.id}>{cinema.name}</option>)}
          </select>
        </label>
        <label className="grid gap-1 text-xs font-medium text-slate-600">Fecha de función
          <input type="date" value={date} onChange={event => setDate(event.target.value || currentDate.format(new Date()))} className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm" />
        </label>
        <Link to={`${PATHS.ADMIN_CATALOG}?create=1`} className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#2563EB] px-3 text-sm font-semibold text-white hover:bg-blue-700"><Film size={16} /> Nueva película</Link>
      </div>
    </div>

    <nav aria-label="Módulos de gestión" className="grid gap-3 sm:grid-cols-2">
      <Link to={PATHS.ADMIN_CATALOG} className={`${panel} flex items-center gap-3 p-4 hover:border-blue-300 focus-visible:outline-2 focus-visible:outline-blue-600`}>
        <Film className="size-5 text-blue-700" aria-hidden="true" />
        <span><span className="block font-semibold">Administrar cartelera</span><span className="text-sm text-slate-600">Ubicación de títulos, próximos estrenos y preventas</span></span>
      </Link>
      <Link to={PATHS.ADMIN_CINEMAS} className={`${panel} flex items-center gap-3 p-4 hover:border-blue-300 focus-visible:outline-2 focus-visible:outline-blue-600`}>
        <Building2 className="size-5 text-blue-700" aria-hidden="true" />
        <span><span className="block font-semibold">Administrar cines y sedes</span><span className="text-sm text-slate-600">Registro de sedes y consulta de salas</span></span>
      </Link>
    </nav>

    {overview.isPending && <p role="status" className={`${panel} p-6 text-sm text-slate-600`}>Cargando el resumen operativo…</p>}
    {overview.isError && <div role="alert" className={`${panel} p-6 text-sm text-red-800`}>No se pudo consultar el resumen. <button type="button" className="font-semibold underline" onClick={() => void overview.refetch()}>Reintentar</button></div>}
    {data && metrics && !overview.isError && <div aria-busy={overview.isFetching} className={`space-y-5 ${overview.isPlaceholderData ? 'opacity-60' : ''}`}>
      <section aria-label="Indicadores de operación" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <AdminStatCard label="Películas publicadas" value={number.format(metrics.movies)} icon={<Film size={17} />} detail={cinemaId ? 'Con función en la sede y fecha' : 'Catálogo de CineTrux'} />
        <AdminStatCard label="Funciones programadas" value={number.format(metrics.showtimes)} icon={<CalendarDays size={17} />} detail="Funciones vigentes para la fecha" />
        <AdminStatCard label="Ocupación" value={metrics.occupancy === null ? 'Sin datos' : percent.format(metrics.occupancy)} icon={<Armchair size={17} />} detail="Entradas pagadas o usadas por butaca habilitada" />
        <AdminStatCard label="Ingresos simulados" value={amount} icon={<Coins size={17} />} detail="Órdenes pagadas de las funciones filtradas" />
        <AdminStatCard label="Sedes y salas operativas" value={`${metrics.cinemas} / ${metrics.rooms}`} icon={<Building2 size={17} />} />
        <AdminStatCard label="Entradas emitidas" value={number.format(metrics.issued)} icon={<Ticket size={17} />} />
        <AdminStatCard label="Reservas activas" value={number.format(metrics.reserved)} icon={<Clock size={17} />} />
        <AdminStatCard label="Productos disponibles" value={metrics.products ?? 'Sin datos por sede'} icon={<Popcorn size={17} />} />
      </section>
      <div className="grid gap-4 xl:grid-cols-[2fr_1fr]">
        <section className={`${panel} p-5`}>
          <h2 className="font-semibold">Funciones por día</h2><p className="text-sm text-slate-500">Siete días a partir de la fecha seleccionada</p>
          {data.weekly.some(day => day.count > 0) ? <ol className="mt-5 grid grid-cols-7 items-end gap-2" aria-label="Funciones por fecha">
            {data.weekly.map((day, index) => <li key={day.date} className="grid min-w-0 gap-2 text-center text-xs text-slate-600">
              <div className="flex h-28 flex-col items-center justify-end gap-1"><span>{day.count}</span><div aria-hidden="true" className={`w-full max-w-12 rounded-t-md ${index === 0 ? 'bg-[#2563EB]' : 'bg-blue-300'}`} style={{ height: day.count / max * 88 }} /></div>
              <span>{dayLabel.format(new Date(`${day.date}T12:00:00-05:00`))}</span>
            </li>)}
          </ol> : <p className="mt-8 text-sm text-slate-500">No hay funciones en este período.</p>}
        </section>
        <section id="estado-de-servicios" ref={servicesSection} className={`${panel} scroll-mt-20 p-5`}>
          <h2 className="flex items-center gap-2 font-semibold"><Activity size={17} className="text-blue-600" /> Estado del sistema</h2>
          <dl className="mt-3 divide-y divide-slate-100 text-sm">
            {[['Backend API', data.services.api ? 'Disponible' : 'Sin conexión'], ['Base de datos', data.services.database ? 'Disponible' : 'Sin conexión'], ['Servicio ML', { available: 'Disponible', degraded: 'Modelo sin cargar', unavailable: 'Sin conexión' }[data.services.ml]]].map(([label, value]) =>
              <div key={label} className="flex justify-between gap-2 py-2.5"><dt>{label}</dt><dd className={value === 'Disponible' ? 'text-emerald-700' : 'text-amber-800'}>{value}</dd></div>)}
          </dl>
          <Link to={PATHS.MONITORING} className="mt-3 inline-flex text-sm font-semibold text-blue-700 hover:underline">Ver monitoreo del sistema</Link>
        </section>
      </div>
      <section className={`${panel} overflow-hidden`}>
        <h2 className="flex items-center gap-2 px-5 py-4 font-semibold"><Clapperboard size={17} className="text-blue-600" /> Próximas funciones</h2>
        {data.upcoming.length === 0 ? <p className="px-5 pb-5 text-sm text-slate-500">No hay próximas funciones en este período.</p> :
          <div className="overflow-x-auto"><table className="w-full min-w-[610px] text-left text-sm">
            <thead className="bg-slate-100 text-slate-600"><tr>{['Película', 'Sede', 'Sala', 'Horario', 'Estado'].map(label => <th key={label} scope="col" className="px-5 py-2 font-medium">{label}</th>)}</tr></thead>
            <tbody className="divide-y divide-slate-100">{data.upcoming.map(show => <tr key={show.id}>
              <td className="px-5 py-3 font-medium">{show.movie}</td><td className="px-5 py-3">{show.cinema}</td><td className="px-5 py-3">{show.room}</td>
              <td className="px-5 py-3"><time dateTime={show.startsAt}>{displayDate.format(new Date(show.startsAt))}</time></td>
              <td className="px-5 py-3"><span className={`whitespace-nowrap rounded-full px-2 py-1 text-xs font-medium ${show.status === 'ON_SALE' ? 'bg-emerald-50 text-emerald-800' : 'bg-slate-100 text-slate-700'}`}>{statusLabels[show.status] ?? show.status}</span></td>
            </tr>)}</tbody>
          </table></div>}
      </section>
    </div>}
  </div>;
}
