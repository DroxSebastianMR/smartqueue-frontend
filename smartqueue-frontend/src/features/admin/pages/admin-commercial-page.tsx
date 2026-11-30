import { useState, type FormEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { CalendarDays, Armchair, BarChart3, Clock3, Download, ReceiptText, Ticket, UsersRound } from 'lucide-react';
import { AdminPageHeader, AdminStatCard } from '../components';
import { AdminCommercialEmpty, AdminCommercialTable } from '../components/admin-commercial-table';
import { adminStyles } from '../constants/admin-styles';
import { commercialMoney, commercialQuery, type CommercialFilters, type CommercialShowtime, type CommercialSnapshot } from '../services/admin-commercial.service';
import { formatLabels } from '../services/admin-ticket-tariffs.service';

const limaDay = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima', year: 'numeric', month: '2-digit', day: '2-digit' });
const limaTime = new Intl.DateTimeFormat('es-PE', { timeZone: 'America/Lima', dateStyle: 'short', timeStyle: 'short' });
const pageSize = 15;
const statuses: Record<string, string> = {
  SCHEDULED: 'Programada', ON_SALE: 'En venta', SOLD_OUT: 'Agotada', CANCELLED: 'Cancelada', FINISHED: 'Finalizada',
};

function totals(rows: CommercialShowtime[]) {
  return rows.reduce((sum, row) => ({
    sales: sum.sales + row.sales, tickets: sum.tickets + row.tickets, reserved: sum.reserved + row.reserved,
    pending: sum.pending + row.pendingOrders, available: sum.available + (row.available ?? 0),
    open: sum.open + Number(row.available !== null),
    capacity: sum.capacity + row.capacity, sold: sum.sold + row.soldSeats,
  }), { sales: 0, tickets: 0, reserved: 0, pending: 0, available: 0, open: 0, capacity: 0, sold: 0 });
}

function occupancy(sold: number, capacity: number) {
  return capacity ? `${Math.round(sold * 100 / capacity)} %` : '—';
}

function exportCommercial(data: CommercialSnapshot, day: string) {
  const columns = ['Película', 'Sede', 'Sala', 'Inicio (Lima)', 'Estado', 'Ventas', 'Emitidas', 'Retenidas', 'Aforo', 'Disponibles'];
  const rows = data.rows.map(row => [
    row.film, row.cinema, row.room, limaTime.format(new Date(row.startsAt)), statuses[row.status] ?? row.status,
    row.sales, row.tickets, row.reserved, row.capacity, row.status === 'SOLD_OUT' ? 0 : row.available ?? '',
  ]);
  const csv = [columns, ...rows].map(row => row.map(value => {
    const safe = typeof value === 'string' && /^[\s]*[=+@-]|^[\t\r\n]/.test(value) ? `'${value}` : String(value);
    return `"${safe.replaceAll('"', '""')}"`;
  }).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `cinetrux-reporte-${day}.csv`;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function ShowtimeAvailability({ rows }: { rows: CommercialShowtime[] }) {
  const [page, setPage] = useState(1);
  const last = Math.max(1, Math.ceil(rows.length / pageSize));
  const current = Math.min(page, last);
  return <AdminCommercialTable title="Disponibilidad por función"
    description="Las butacas habilitadas que no están emitidas ni retenidas cuentan como disponibles mientras la venta esté abierta."
    columns={['Película y función', 'Sede y sala', 'Estado', 'Ventas', 'Emitidas', 'Retenidas', 'Disponibles']}
    footer={last > 1 && <div className="flex flex-wrap items-center justify-end gap-3 border-t border-slate-200 px-4 py-3 text-sm text-slate-600">
      <span>Página {current} de {last}</span>
      <button type="button" disabled={current === 1} onClick={() => setPage(current - 1)} className={`${adminStyles.secondaryButton} border disabled:opacity-50`}>Anterior</button>
      <button type="button" disabled={current === last} onClick={() => setPage(current + 1)} className={`${adminStyles.secondaryButton} border disabled:opacity-50`}>Siguiente</button>
    </div>}>
    {rows.slice((current - 1) * pageSize, current * pageSize).map(row => <tr key={row.id} className="hover:bg-slate-50">
      <td><p className="font-semibold text-slate-900">{row.film}</p><p className="mt-1 text-xs text-slate-600">{limaTime.format(new Date(row.startsAt))} · {formatLabels[row.format as keyof typeof formatLabels] ?? row.format}</p></td>
      <td><p>{row.cinema}</p><p className="mt-1 text-xs text-slate-600">{row.room}</p></td>
      <td><span className={`rounded-full px-2.5 py-1 text-xs font-medium ${row.available !== null ? 'bg-emerald-50 text-emerald-800' : 'bg-slate-100 text-slate-700'}`}>
        {row.status === 'ON_SALE' && row.available === null ? 'Venta cerrada' : statuses[row.status] ?? row.status}
      </span></td>
      <td>{row.sales}</td><td>{row.tickets}</td><td>{row.reserved}</td>
      <td>{row.status === 'SOLD_OUT' ? '0' : row.available === null ? '—' : <><strong className="text-slate-900">{row.available}</strong><span className="text-slate-500"> / {row.capacity}</span></>}</td>
    </tr>)}
  </AdminCommercialTable>;
}

function SiteReport({ rows }: { rows: CommercialShowtime[] }) {
  const byCinema = new Map<string, CommercialShowtime[]>();
  for (const row of rows) {
    const cinema = byCinema.get(row.cinemaId);
    if (cinema) cinema.push(row);
    else byCinema.set(row.cinemaId, [row]);
  }
  return <AdminCommercialTable title="Resumen por sede" description="La ocupación mide butacas emitidas sobre el aforo habilitado de las funciones no canceladas."
    columns={['Sede', 'Funciones', 'Ventas', 'Emitidas', 'Aforo', 'Ocupación']}>
    {[...byCinema.values()].sort((a, b) => a[0].cinema.localeCompare(b[0].cinema, 'es')).map(shows => {
      const sums = totals(shows);
      const active = shows.filter(show => show.status !== 'CANCELLED');
      const occupancyTotals = totals(active);
      return <tr key={shows[0].cinemaId} className="hover:bg-slate-50"><td className="font-semibold text-slate-900">{shows[0].cinema}</td>
        <td>{shows.length}</td><td>{sums.sales}</td><td>{sums.tickets}</td><td>{occupancyTotals.capacity}</td><td>{occupancy(occupancyTotals.sold, occupancyTotals.capacity)}</td></tr>;
    })}
  </AdminCommercialTable>;
}

export function AdminCommercialPage({ reports = false }: { reports?: boolean }) {
  const [filters, setFilters] = useState<CommercialFilters>(() => {
    const now = Date.now();
    return { from: limaDay.format(new Date(now)), through: limaDay.format(new Date(now + 6 * 86_400_000)), cinemaId: '' };
  });
  const [cinemas, setCinemas] = useState<CommercialSnapshot['cinemas']>([]);
  const query = useQuery({ ...commercialQuery(filters), refetchInterval: reports ? false : 30_000 });
  const data = query.data;
  const summary = data && totals(data.rows);
  const occupancyTotals = data && reports && totals(data.rows.filter(row => row.status !== 'CANCELLED'));
  function apply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    if (data) setCinemas(data.cinemas);
    setFilters({ from: String(fields.get('from')), through: String(fields.get('through')), cinemaId: String(fields.get('cinemaId')) });
  }
  return <main className={`${adminStyles.page} [color-scheme:light]`}>
    <AdminPageHeader eyebrow="Gestión comercial" title={reports ? 'Reportes generales' : 'Reservas y ventas'}
      description={reports ? 'Consulta el desempeño de taquilla y la ocupación por sede.' : 'Consulta ventas, compradores y butacas disponibles en cada función.'}
      actions={reports && data && data.rows.length > 0 && <button type="button" onClick={() => exportCommercial(data, filters.from)} className={adminStyles.actionButton}><Download size={16} /> Exportar CSV</button>} />
    <form onSubmit={apply} className={`${adminStyles.panel} flex flex-wrap items-end gap-3 p-4`}>
      <label className="min-w-44 flex-1 text-sm font-medium">Sede<select name="cinemaId" className={adminStyles.field} defaultValue={filters.cinemaId}>
        <option value="">Todas las sedes</option>{(data?.cinemas ?? cinemas).map(cinema => <option key={cinema.id} value={cinema.id}>{cinema.name}</option>)}
      </select></label>
      <label className="min-w-36 text-sm font-medium">Desde<input name="from" type="date" required defaultValue={filters.from} className={adminStyles.field} /></label>
      <label className="min-w-36 text-sm font-medium">Hasta<input name="through" type="date" required defaultValue={filters.through} className={adminStyles.field} /></label>
      <button type="submit" className={`${adminStyles.secondaryButton} border`}>Aplicar filtros</button>
      <p className="basis-full text-xs text-slate-600">Fechas de inicio de la función en hora de Lima. Máximo 31 días.</p>
    </form>
    {query.isPending && <AdminCommercialEmpty><p role="status">Cargando operación comercial…</p></AdminCommercialEmpty>}
    {query.isError && <AdminCommercialEmpty><p role="alert">{query.error.message}</p><button type="button" className="mt-3 font-semibold text-blue-700" onClick={() => void query.refetch()}>Reintentar</button></AdminCommercialEmpty>}
    {data && summary && <>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <AdminStatCard label="Ventas confirmadas" value={summary.sales} detail="Órdenes pagadas" icon={<ReceiptText />} />
        <AdminStatCard label={reports ? 'Funciones' : 'Compradores únicos'} value={reports ? data.rows.length : data.buyers} detail={reports ? 'Funciones del período' : 'Cuentas con orden pagada o entrada emitida sin orden'} icon={reports ? <CalendarDays /> : <UsersRound />} />
        <AdminStatCard label="Entradas emitidas" value={summary.tickets} detail="Entradas pagadas o utilizadas" icon={<Ticket />} tone="green" />
        <AdminStatCard label={reports ? 'Ocupación' : 'Butacas disponibles'} value={reports && occupancyTotals ? occupancy(occupancyTotals.sold, occupancyTotals.capacity) : summary.open ? summary.available : '—'}
          detail={reports ? 'Sobre el aforo habilitado' : summary.open ? `En ${summary.open} funciones con venta abierta` : 'Sin funciones con venta abierta'}
          icon={reports ? <BarChart3 /> : <Armchair />} tone="slate" />
      </div>
      <div className={`${adminStyles.panel} flex flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3 text-sm text-slate-600`}>
        <span className="flex items-center gap-2"><Clock3 size={16} className="text-blue-700" /> {summary.pending} órdenes pendientes vigentes · {summary.reserved} butacas retenidas</span>
        {reports && <span>Importe en órdenes pagadas <strong className="text-slate-900">{data.revenue.length ? data.revenue.map(item => commercialMoney(item.cents, item.currency)).join(' · ') : 'S/ 0.00'}</strong></span>}
      </div>
      {data.rows.length === 0 ? <AdminCommercialEmpty>No hay funciones en el período seleccionado.</AdminCommercialEmpty>
        : reports ? <SiteReport rows={data.rows} /> : <ShowtimeAvailability key={JSON.stringify(filters)} rows={data.rows} />}
      <p className="text-xs leading-5 text-slate-600">Datos de la operación registrada. La cotización pública es simulada y por sí sola no genera ventas. Última consulta {limaTime.format(new Date(data.observedAt))}.</p>
    </>}
  </main>;
}
