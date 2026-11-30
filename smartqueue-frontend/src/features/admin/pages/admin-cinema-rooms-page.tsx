import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Armchair, ArrowLeft, Film, Pencil } from 'lucide-react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { cinemasList } from '@/features/admin/services/admin-cinemas.service';
import { PATHS } from '@/app/router/constants/paths';
import { AdminPageHeader, AdminStatCard } from '@/features/admin/components';
import { adminStyles } from '@/features/admin/constants/admin-styles';
import { apiClient, apiGet } from '@/infrastructure/api/client/axios.instance';

const formats = { TWO_D: '2D', THREE_D: '3D', INFINITY_VISION: 'Infinity Vision' };
const states = { ACTIVE: 'Activa', MAINTENANCE: 'Mantenimiento', CLOSED: 'Cerrada' };
const seatTypes: Record<string, string> = { STANDARD: 'Estándar', PREMIUM: 'Premium', ACCESSIBLE: 'Accesible', COMPANION: 'Acompañante' };
type Room = { id: string; name: string; capacity: number; supportedFormats: (keyof typeof formats)[]; status: keyof typeof states; cleanupBufferMinutes: number };
type Seat = { id: string; row: string; number: number; type: string; status: string };

function RoomEditor({ room, slug, onClose, onSaved }: { room: Room; slug: string; onClose: () => void; onSaved: () => void }) {
  const client = useQueryClient();
  const save = useMutation({
    mutationFn: (input: Omit<Room, 'id'>) => apiClient.patch(`/admin/auditoriums/${encodeURIComponent(room.id)}`, input),
    onSuccess: async () => {
      await Promise.all([
        client.invalidateQueries({ queryKey: ['admin', 'cinemas', slug, 'rooms'] }),
        client.invalidateQueries({ queryKey: ['admin', 'overview'] }),
      ]);
      onSaved();
    },
  });
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const supportedFormats = form.getAll('formats') as Room['supportedFormats'];
    save.mutate({
      name: String(form.get('name') ?? '').trim(),
      capacity: Number(form.get('capacity')),
      cleanupBufferMinutes: Number(form.get('cleanup')),
      status: form.get('status') as Room['status'],
      supportedFormats,
    });
  }
  return <form onSubmit={submit} className="mt-5 grid gap-4 border-t border-slate-200 pt-5 sm:grid-cols-2">
    <h3 className="font-semibold sm:col-span-2">Editar sala</h3>
    <label className="text-sm font-medium">Nombre<input name="name" defaultValue={room.name} required maxLength={80} className={adminStyles.field} /></label>
    <label className="text-sm font-medium">Estado<select name="status" defaultValue={room.status} className={adminStyles.field}>{Object.entries(states).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
    <label className="text-sm font-medium">Aforo configurado<input name="capacity" type="number" min={1} max={1000} required defaultValue={room.capacity} className={adminStyles.field} /></label>
    <label className="text-sm font-medium">Limpieza (minutos)<input name="cleanup" type="number" min={0} max={120} required defaultValue={room.cleanupBufferMinutes} className={adminStyles.field} /></label>
    <fieldset className="sm:col-span-2">
      <legend className="text-sm font-medium">Formatos de proyección</legend>
      <div className="mt-2 flex flex-wrap gap-3">{Object.entries(formats).map(([key, label]) => <label key={key} className="flex items-center gap-1.5 text-sm"><input type="checkbox" name="formats" value={key} defaultChecked={room.supportedFormats.includes(key as keyof typeof formats)} />{label}</label>)}</div>
    </fieldset>
    {save.isError && <p role="alert" className="text-sm text-red-800 sm:col-span-2">{save.error.message}</p>}
    <div className="flex gap-3 sm:col-span-2">
      <button type="submit" className={adminStyles.actionButton} disabled={save.isPending}>{save.isPending ? 'Guardando…' : 'Guardar cambios'}</button>
      <button type="button" onClick={onClose} disabled={save.isPending} className="text-sm font-semibold text-slate-700">Cancelar</button>
    </div>
  </form>;
}

export function AdminCinemaRoomsPage() {
  const { slug = '' } = useParams();
  const [params] = useSearchParams();
  const [editing, setEditing] = useState<string>();
  const [savedRoom, setSavedRoom] = useState<string>();
  const venue = useQuery({
    queryKey: ['admin', 'cinemas'],
    queryFn: cinemasList,
    select: cinemas => cinemas.find(cinema => cinema.slug === slug),
  });
  const rooms = useQuery({
    queryKey: ['admin', 'cinemas', slug, 'rooms'],
    queryFn: () => apiGet<Room[]>(`/admin/cinemas/${encodeURIComponent(slug)}/auditoriums`),
  });
  const room = rooms.data?.find(item => item.id === params.get('sala'));
  const seats = useQuery({
    queryKey: ['admin', 'auditoriums', room?.id, 'seats'],
    enabled: Boolean(room),
    queryFn: () => apiGet<Seat[]>(`/admin/auditoriums/${encodeURIComponent(room!.id)}/seats`),
  });
  const rows = new Map<string, Seat[]>();
  for (const seat of seats.data ?? []) {
    const row = rows.get(seat.row) ?? [];
    row.push(seat);
    rows.set(seat.row, row);
  }

  return <div className={adminStyles.page}>
    <Link to={`${PATHS.ADMIN_CINEMAS}?sede=${encodeURIComponent(slug)}`} className="inline-flex items-center gap-2 text-sm font-semibold text-blue-700 hover:underline"><ArrowLeft size={16} /> Volver a sedes</Link>
    <AdminPageHeader eyebrow="Cines y sedes" title="Salas y butacas" description={venue.data?.name ?? slug} />
    {rooms.isPending ? <p role="status">Cargando salas…</p> : rooms.isError ? (
      <p role="alert" className="text-red-800">{rooms.error.message} <button type="button" className="underline" onClick={() => void rooms.refetch()}>Reintentar</button></p>
    ) : <>
      <div className="grid gap-3 sm:grid-cols-3">
        <AdminStatCard label="Salas registradas" value={rooms.data.length} icon={<Film />} />
        <AdminStatCard label="Salas activas" value={rooms.data.filter(item => item.status === 'ACTIVE').length} icon={<Film />} tone="green" />
        <AdminStatCard label="Aforo configurado de la sede" value={rooms.data.reduce((sum, item) => sum + item.capacity, 0)} icon={<Armchair />} />
      </div>
      {rooms.data.length === 0 ? <p className={`${adminStyles.panel} p-5`}>Esta sede todavía no tiene salas.</p> : <div className="grid items-start gap-4 lg:grid-cols-[minmax(15rem,1fr)_minmax(0,2fr)]">
        <section className={`${adminStyles.panel} p-4`} aria-label="Salas de la sede">
          <h2 className="mb-3 font-semibold">Salas de la sede</h2>
          <ul className="space-y-2">{rooms.data.map(item => <li key={item.id}>
            <Link to={`?sala=${encodeURIComponent(item.id)}`} aria-current={room?.id === item.id ? 'page' : undefined}
              onClick={() => { setEditing(undefined); setSavedRoom(undefined); }}
              className={`block rounded-lg border p-3 ${room?.id === item.id ? 'border-blue-300 bg-blue-50' : 'border-slate-200 hover:bg-slate-50'}`}>
              <span className="block font-semibold">{item.name}</span>
              <span className="text-sm text-slate-600">{item.supportedFormats.map(format => formats[format]).join(' · ')} · {item.capacity} de aforo · {states[item.status]}</span>
            </Link>
          </li>)}</ul>
        </section>
        <section className={`${adminStyles.panel} p-5`}>
          {!room ? <p className="text-sm text-slate-600">{params.has('sala') ? 'La sala indicada no pertenece a esta sede.' : 'Selecciona una sala para consultar su información y sus butacas.'}</p> : <>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-xl font-semibold">{room.name}</h2>
                <p className="mt-1 text-sm text-slate-600">{states[room.status]} · {room.supportedFormats.map(format => formats[format]).join(' · ')} · {room.cleanupBufferMinutes} min de limpieza</p>
              </div>
              {editing !== room.id && <button type="button" className={adminStyles.actionButton} onClick={() => { setSavedRoom(undefined); setEditing(room.id); }}><Pencil size={16} /> Editar sala</button>}
            </div>
            {editing === room.id && <RoomEditor key={room.id} slug={slug} room={room}
              onClose={() => setEditing(undefined)} onSaved={() => { setSavedRoom(room.id); setEditing(undefined); }} />}
            {savedRoom === room.id && <p role="status" className="mt-4 text-sm text-green-800">Cambios guardados.</p>}
            <div className="mt-6 border-t border-slate-200 pt-5">
              <h3 className="font-semibold">Plano de sala</h3>
              {seats.data && <p className="mt-1 text-sm text-slate-600">{seats.data.length} registradas · {seats.data.filter(seat => seat.status === 'AVAILABLE').length} habilitadas</p>}
            </div>
            {seats.isPending ? <p role="status" className="mt-2 text-sm text-slate-600">Cargando butacas…</p> : seats.isError ? <p role="alert" className="mt-2 text-sm text-red-800">No se pudieron cargar las butacas. <button type="button" className="underline" onClick={() => void seats.refetch()}>Reintentar</button></p> : rows.size === 0 ? <p className="mt-2 text-sm text-slate-600">Esta sala todavía no tiene butacas registradas.</p> :
              <div className="mt-3 overflow-x-auto rounded-xl border border-slate-200 bg-slate-50 p-4">
                <div className="mx-auto mb-5 w-fit rounded-b-xl border-b-2 border-blue-300 px-12 pb-1 text-center text-xs font-semibold tracking-wider text-slate-600">PANTALLA</div>
                <div className="mx-auto grid w-max gap-2">{[...rows].map(([row, items]) => <div key={row} className="flex items-center gap-1.5">
                <span className="w-8 text-sm font-semibold text-slate-700">{row}</span>
                {items.map(seat => <span key={seat.id} title={`${row}${seat.number} · ${seatTypes[seat.type] ?? seat.type}${seat.status === 'AVAILABLE' ? '' : ' · Inhabilitada'}`}
                  className={`grid size-7 place-items-center rounded text-xs ${seat.status !== 'AVAILABLE' ? 'bg-slate-200 text-slate-500 line-through' : seat.type === 'STANDARD' ? 'bg-slate-100 text-slate-700' : 'bg-blue-100 text-blue-900'}`}>{seat.number}</span>)}
              </div>)}</div>
                <p className="mt-4 text-center text-xs text-slate-600">Gris claro: estándar · Azul: tipo especial · Tachada: inhabilitada</p>
              </div>}
          </>}
        </section>
      </div>}
    </>}
  </div>;
}
