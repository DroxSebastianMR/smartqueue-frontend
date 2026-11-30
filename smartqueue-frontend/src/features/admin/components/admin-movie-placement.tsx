import { useEffect, useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { CalendarDays, Film, ShieldCheck, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { apiClient } from '@/infrastructure/api/client/axios.instance';
import type { AdminMovie, MovieCatalogSection } from '@/features/admin/types/admin-movie.types';

const limaDay = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Lima' });

export function AdminMoviePlacement({ movie, onClose }: { movie: AdminMovie; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [section, setSection] = useState<MovieCatalogSection>(() => movie.placements?.[0]?.section ?? 'NOW_PLAYING');
  const [releaseDate, setReleaseDate] = useState(movie.releaseDate ?? '');
  const placement = movie.placements?.find(item => item.section === section);
  const hasOther = movie.sections.some(item => item !== section);
  const now = Date.now();
  let visibility = 'Sin ubicación en esta sección';
  if (placement) {
    if (placement.startsAt && Date.parse(placement.startsAt) > now) visibility = 'Publicación programada';
    else if (placement.endsAt && Date.parse(placement.endsAt) <= now) visibility = 'Vigencia finalizada';
    else visibility = 'Visible al público';
  }
  const [confirmRemoval, setConfirmRemoval] = useState(false);
  const client = useQueryClient();
  const [protectedSale, setProtectedSale] = useState(movie.smartQueueEnabled);
  const smartQueue = useMutation({
    mutationFn: async (enabled: boolean) => (await apiClient.patch<AdminMovie>(
      `/admin/movies/${encodeURIComponent(movie.slug)}`, { smartQueueEnabled: enabled },
    )).data,
    onSuccess: async updated => {
      setProtectedSale(updated.smartQueueEnabled);
      await client.invalidateQueries({ queryKey: ['admin', 'movies'] });
    },
  });
  const mutation = useMutation({
    mutationFn: async (form: FormData | null) => {
      const url = `/admin/movies/${encodeURIComponent(movie.slug)}/placements/${section}`;
      if (!form) await apiClient.delete(url);
      else await apiClient.put(url, {
        priority: Number(form.get('priority')),
        startDate: form.get('startDate') || null,
        endDate: form.get('endDate') || null,
        releaseDate: releaseDate && releaseDate !== movie.releaseDate ? releaseDate : undefined,
        replaceOther: form.has('replaceOther'),
      });
    },
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ['admin', 'movies'] });
      onClose();
    },
  });
  useEffect(() => { dialog.current?.showModal(); }, []);

  return <dialog ref={dialog} aria-labelledby="placement-title"
    onCancel={event => { event.preventDefault(); if (!mutation.isPending) onClose(); }}
    className="m-auto max-h-[calc(100dvh_-_2rem)] w-[calc(100%_-_2rem)] max-w-lg rounded-xl bg-white text-slate-800 shadow-xl backdrop:bg-slate-950/45">
    <form className="space-y-4 p-5 [color-scheme:light] sm:p-6" onSubmit={event => { event.preventDefault(); mutation.mutate(new FormData(event.currentTarget)); }}>
      <header className="flex items-start gap-3">
        {movie.posterUrl && <img src={movie.posterUrl} alt="" className="h-20 w-14 shrink-0 rounded-md bg-slate-100 object-cover" />}
        <div className="min-w-0 flex-1"><h2 id="placement-title" className="text-lg font-semibold">Programar en cartelera</h2>
          <p className="mt-1 font-medium">{movie.title}</p>
          <p className="mt-1 text-xs text-slate-600">{[movie.ageRating, movie.durationMinutes ? `${movie.durationMinutes} min` : '', movie.genres.join(' · ')].filter(Boolean).join(' · ')}</p>
        </div>
        <button type="button" aria-label="Cerrar" disabled={mutation.isPending} onClick={onClose} className="rounded-lg p-2 text-slate-600 hover:bg-slate-100"><X size={18} /></button>
      </header>
      <section className={`rounded-xl border p-3 motion-safe:transition-colors ${protectedSale ? 'border-amber-200 bg-amber-50/80' : 'border-slate-200 bg-slate-50'}`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="flex items-center gap-2 text-sm font-semibold"><ShieldCheck size={17} className={protectedSale ? 'text-amber-800' : 'text-blue-700'} aria-hidden="true" /> SmartQueue · Alta demanda</h3>
          <Button type="button" role="switch" aria-label="SmartQueue para esta película" aria-checked={protectedSale === true}
            variant="outline" disabled={smartQueue.isPending || mutation.isPending}
            className={protectedSale ? 'border-amber-300 bg-white text-amber-900 hover:bg-amber-100' : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-100'}
            onClick={() => smartQueue.mutate(!protectedSale)}>
            {smartQueue.isPending ? 'Guardando…' : protectedSale ? 'Activado' : 'Desactivado'}
          </Button>
        </div>
        <p className="mt-2 text-xs leading-5 text-slate-700">
          {protectedSale
            ? 'Cada función tendrá su propia fila virtual cuando abra la venta. Con cupo disponible, el público pasa a elegir sus butacas; si se llena, espera su turno.'
            : 'Activa la fila virtual para organizar el acceso a las funciones de esta película cuando abra la venta.'}
        </p>
        {smartQueue.isSuccess && <p role="status" className="mt-1 text-xs font-medium text-slate-700">Cambio guardado.</p>}
        {smartQueue.isError && <p role="alert" className="mt-2 text-sm text-red-800">{smartQueue.error.message}</p>}
      </section>
      <fieldset>
        <legend className="mb-2 text-sm font-semibold">Ubicación pública</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {([{ value: 'NOW_PLAYING', label: 'En cartelera', Icon: Film, caption: 'Exhibición actual' }, { value: 'UPCOMING', label: 'Próximos estrenos', Icon: CalendarDays, caption: 'Anuncio antes del estreno' }] as const).map(({ value, label, Icon, caption }) =>
            <label key={value} className={`relative flex cursor-pointer gap-2 rounded-xl border p-3 text-sm focus-within:ring-2 focus-within:ring-blue-500 ${section === value ? 'border-blue-400 bg-blue-50 text-blue-900' : 'border-slate-200 text-slate-700 hover:bg-slate-50'}`}>
              <input type="radio" className="sr-only" name="section" checked={section === value} disabled={mutation.isPending}
                onChange={() => { mutation.reset(); setConfirmRemoval(false); setSection(value); }} />
              <Icon size={17} className="mt-0.5 shrink-0 text-blue-700" /><span><strong className="block">{label}</strong><span className="text-xs">{caption}</span></span>
            </label>)}
        </div>
      </fieldset>
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2 text-xs">
        <span className="font-semibold text-slate-700">{visibility}</span>
        {movie.presale && <span className="rounded-full bg-amber-50 px-2 py-1 font-semibold text-amber-800">Preventa habilitada</span>}
      </div>
      <div key={section} className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="grid gap-1 text-sm font-medium">Visible desde
            <input name="startDate" type="date" defaultValue={placement?.startsAt ? limaDay.format(new Date(placement.startsAt)) : ''} className="h-10 rounded-lg border border-slate-300 px-3" />
          </label>
          <label className="grid gap-1 text-sm font-medium">Visible hasta (inclusive)
            <input name="endDate" type="date" defaultValue={placement?.endsAt ? limaDay.format(new Date(Date.parse(placement.endsAt) - 1)) : ''} className="h-10 rounded-lg border border-slate-300 px-3" />
          </label>
        </div>
        <p className="text-xs text-slate-600">Fechas en hora de Lima. Deja un campo vacío para que ese extremo quede abierto.</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="grid gap-1 text-sm font-medium">Fecha de estreno
            <input type="date" required={Boolean(movie.releaseDate)} value={releaseDate} onChange={event => setReleaseDate(event.target.value)} className="h-10 rounded-lg border border-slate-300 px-3" />
          </label>
          <label className="grid gap-1 text-sm font-medium">Prioridad (0 primero)
            <input name="priority" required min={0} max={999} type="number" className="h-10 rounded-lg border border-slate-300 px-3" defaultValue={placement?.priority ?? 0} />
          </label>
        </div>
        {hasOther && <label className="flex items-center gap-2 text-sm font-medium"><input name="replaceOther" type="checkbox" /> Mover a esta sección y retirar de la otra</label>}
      </div>
      {mutation.isError && <p role="alert" className="text-sm text-red-800">{mutation.error.message}</p>}
      {confirmRemoval && <div className="rounded-lg bg-rose-50 p-3 text-sm text-rose-900">Se retirará de la sección seleccionada. La película seguirá en el catálogo.</div>}
      <div className="flex flex-wrap justify-end gap-2 border-t border-slate-200 pt-4">
        <Button type="button" variant="ghost" className="text-slate-700 hover:bg-slate-100 hover:text-slate-900" onClick={confirmRemoval ? () => setConfirmRemoval(false) : onClose} disabled={mutation.isPending}>Cancelar</Button>
        {movie.sections.includes(section) && <Button type="button" variant="outline" className="border-rose-200 bg-white text-rose-800 hover:bg-rose-50" disabled={mutation.isPending} onClick={() => confirmRemoval ? mutation.mutate(null) : setConfirmRemoval(true)}>{confirmRemoval ? 'Confirmar retiro' : 'Retirar de sección'}</Button>}
        {!confirmRemoval && <Button type="submit" className="bg-[#2563EB] text-white hover:bg-blue-700" disabled={mutation.isPending}>{mutation.isPending ? 'Guardando…' : 'Guardar programación'}</Button>}
      </div>
    </form>
  </dialog>;
}
