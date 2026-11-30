import { useId, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Clock3, Film } from 'lucide-react';
import { apiPost } from '@/infrastructure/api/client/axios.instance';
import { adminStyles } from '../constants/admin-styles';
import { adminMoviesService } from '../services/admin-movies.service';
import { formatLabels, formatPriceFields, tariffsQuery, type ProjectionFormat } from '../services/admin-ticket-tariffs.service';
import type { AdminMovie } from '../types/admin-movie.types';

export type SchedulingRoom = { id: string; name: string; status: string; supportedFormats: string[]; cleanupBufferMinutes: number };

function localInstant(date: string, time: string, zone: string) {
  if (!date || !time) return undefined;
  const formatter = new Intl.DateTimeFormat('sv-SE', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  const expected = `${date} ${time}`;
  const target = Date.parse(`${date}T${time}:00Z`);
  if (!Number.isFinite(target)) return undefined;
  let value = target;
  for (let attempt = 0; attempt < 3; attempt++) {
    const shown = formatter.format(value);
    if (shown === expected) return new Date(value);
    value += target - Date.parse(shown.replace(' ', 'T') + ':00Z');
  }
  return undefined;
}

export function AdminShowtimeForm({ rooms, date, zone, selectedRoom, onClose }: { rooms: SchedulingRoom[]; date: string; zone: string; selectedRoom?: string; onClose: () => void }) {
  const id = useId();
  const activeRooms = rooms.filter(room => room.status === 'ACTIVE');
  const [roomId, setRoomId] = useState(selectedRoom || activeRooms[0]?.id || '');
  const [search, setSearch] = useState('');
  const [movie, setMovie] = useState<AdminMovie>();
  const [versionId, setVersionId] = useState('');
  const [startTime, setStartTime] = useState('13:00');
  const [opens, setOpens] = useState('');
  const [override, setOverride] = useState<string>();
  const client = useQueryClient();
  const movies = useQuery({ queryKey: ['admin', 'schedule-movies', search], queryFn: () => adminMoviesService.list({ status: 'PUBLISHED', search }) });
  const tariffs = useQuery(tariffsQuery);
  const room = activeRooms.find(item => item.id === roomId);
  const versions = movie?.versions.filter(version => room?.supportedFormats.includes(version.format)) ?? [];
  const version = versions.find(item => item.id === versionId) ?? versions[0];
  const format = version?.format as ProjectionFormat | undefined;
  const suggested = format ? tariffs.data?.[formatPriceFields[format]] : undefined;
  const price = override ?? (suggested === undefined ? '' : (suggested / 100).toFixed(2));
  const start = localInstant(date, startTime, zone);
  const end = start && movie?.durationMinutes ? new Date(start.getTime() + movie.durationMinutes * 60_000) : undefined;
  const bookingOpens = opens ? localInstant(opens.slice(0, 10), opens.slice(11), zone) : undefined;
  const ready = end && room ? new Date(end.getTime() + room.cleanupBufferMinutes * 60_000) : undefined;
  const clock = new Intl.DateTimeFormat('es-PE', { timeZone: zone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  const save = useMutation({
    mutationFn: (input: object) => apiPost('/admin/showtimes', input),
    onSuccess: async () => {
      await Promise.all([client.invalidateQueries({ queryKey: ['admin', 'showtimes'] }), client.invalidateQueries({ queryKey: ['admin', 'overview'] })]);
      onClose();
    },
  });
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!movie || !version || !room || !start || !end || !price) return;
    save.mutate({ auditoriumId: room.id, movieSlug: movie.slug, movieVersionId: version.id, startsAt: start.toISOString(), endsAt: end.toISOString(), bookingOpensAt: bookingOpens?.toISOString(), basePriceCents: Math.round(Number(price) * 100), currency: 'PEN' });
  }
  return <form onSubmit={submit} className={`${adminStyles.panel} p-5 sm:p-6`}>
    <div className="mb-4 flex items-start gap-3"><Film className="text-blue-700" size={20} /><div><h2 className="font-semibold">Programar función</h2><p className="text-sm text-slate-600">{date} · Zona horaria {zone}</p></div></div>
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      <label className="text-sm font-medium">Sala<select required className={adminStyles.field} value={roomId} onChange={event => { setRoomId(event.target.value); setVersionId(''); setOverride(undefined); }}>
        <option value="">Selecciona una sala activa</option>{activeRooms.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
      </select></label>
      <label className="text-sm font-medium" htmlFor={id}>Buscar película<input id={id} className={adminStyles.field} type="search" placeholder="Escribe un título" value={search} onChange={event => setSearch(event.target.value)} /></label>
      <label className="text-sm font-medium">Película<select required className={adminStyles.field} value={movie?.slug ?? ''} onChange={event => {
        setMovie(movies.data?.data.find(item => item.slug === event.target.value)); setVersionId(''); setOverride(undefined);
      }}><option value="">Selecciona una película publicada</option>
        {movie && !movies.data?.data.some(item => item.slug === movie.slug) && <option value={movie.slug}>{movie.title}</option>}
        {movies.data?.data.map(item => <option key={item.slug} value={item.slug}>{item.title}</option>)}
      </select></label>
      <label className="text-sm font-medium">Versión y formato<select className={adminStyles.field} required value={version?.id ?? ''} onChange={event => { setVersionId(event.target.value); setOverride(undefined); }}>
        <option value="">Sin versión compatible</option>{versions.map(item => <option key={item.id} value={item.id}>{formatLabels[item.format as ProjectionFormat] ?? item.format} · {item.audioLanguage}{item.subtitleLanguage ? ` · Sub. ${item.subtitleLanguage}` : ''}</option>)}
      </select></label>
      <label className="text-sm font-medium">Hora de inicio<input type="time" required value={startTime} onChange={event => setStartTime(event.target.value)} className={adminStyles.field} /></label>
      <label className="text-sm font-medium">Precio base (S/)<input type="number" required min="0" max="1000" step="0.01" value={price} onChange={event => setOverride(event.target.value)} className={adminStyles.field} /></label>
      <label className="text-sm font-medium">Apertura de venta (opcional)<input type="datetime-local" value={opens} onChange={event => setOpens(event.target.value)} className={adminStyles.field} /></label>
    </div>
    <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-slate-600"><span>Horas de inicio habituales</span>
      {['10:00', '13:00', '16:00', '19:00', '22:00'].map(time => <button type="button" key={time} aria-pressed={startTime === time} onClick={() => setStartTime(time)} className={`rounded-full border px-2.5 py-1 ${startTime === time ? 'border-blue-300 bg-blue-50 font-semibold text-blue-900' : 'border-slate-200 bg-white hover:bg-slate-100'}`}>{time}</button>)}
    </div>
    {end && ready && <div className="mt-4 flex flex-wrap items-center gap-4 rounded-lg bg-blue-50 px-4 py-3 text-sm text-blue-900"><Clock3 size={16} /><span>Fin de la película <strong>{clock.format(end)}</strong></span><span>Sala libre después de limpieza <strong>{clock.format(ready)}</strong></span>{suggested !== undefined && override === undefined && <span>Precio sugerido por formato</span>}</div>}
    {movies.isError && <p role="alert" className="mt-3 text-sm text-rose-800">No se pudo consultar el catálogo.</p>}
    {movie && !movie.durationMinutes && <p className="mt-3 text-sm text-amber-800">La película necesita una duración en su ficha.</p>}
    {movie && room && versions.length === 0 && <p className="mt-3 text-sm text-amber-800">La sala no admite ninguna versión de esta película.</p>}
    {movie && start && start.getTime() <= Date.now() && <p className="mt-3 text-sm text-amber-800">Elige una fecha y hora futuras.</p>}
    {opens && (!bookingOpens || (start && bookingOpens >= start)) && <p className="mt-3 text-sm text-amber-800">La venta debe abrir antes de que comience la película.</p>}
    {save.isError && <p role="alert" className="mt-3 text-sm text-rose-800">{save.error.message}</p>}
    <div className="mt-5 flex flex-wrap gap-3">
      <button type="submit" className={`${adminStyles.actionButton} disabled:opacity-50`} disabled={!version || !end || !start || start.getTime() <= Date.now() || Boolean(opens && (!bookingOpens || bookingOpens >= start)) || save.isPending}>{save.isPending ? 'Guardando…' : 'Guardar programación'}</button>
      <button type="button" onClick={onClose} className={adminStyles.secondaryButton} disabled={save.isPending}>Cancelar</button>
    </div>
  </form>;
}
