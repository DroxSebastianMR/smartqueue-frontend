import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Film, Pencil, Plus, Ticket, X } from 'lucide-react';
import { AdminPageHeader } from '@/features/admin/components';
import { adminStyles } from '@/features/admin/constants/admin-styles';
import { categoriesQuery, formatLabels, formatPriceFields, saveCategory, saveTariffs, soles, tariffsQuery, type CustomCategory, type ProjectionFormat, type Tariffs } from '../services/admin-ticket-tariffs.service';

const formats = Object.keys(formatLabels) as ProjectionFormat[];
const sectionStyles = `${adminStyles.panel} p-5 sm:p-6`;

function CategoryEditor({ category, onClose }: { category?: CustomCategory; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => { dialog.current?.showModal(); }, []);
  const client = useQueryClient();
  const save = useMutation({
    mutationFn: (input: Parameters<typeof saveCategory>[0]) => saveCategory(input, category?.id),
    onSuccess: async () => {
      await Promise.all([
        client.invalidateQueries({ queryKey: categoriesQuery.queryKey }),
        client.invalidateQueries({ queryKey: ['ticket-rates'] }),
      ]);
      onClose();
    },
  });
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    save.mutate({
      label: String(fields.get('label')).trim(), description: String(fields.get('description')).trim(),
      percent: Number(fields.get('percent')), formats: fields.getAll('formats') as ProjectionFormat[], enabled: fields.has('enabled'),
    });
  }
  return <dialog ref={dialog} aria-labelledby="category-title" onCancel={event => { event.preventDefault(); if (!save.isPending) onClose(); }}
    className="m-auto max-h-[calc(100dvh_-_2rem)] w-[calc(100%_-_2rem)] max-w-lg rounded-2xl bg-white text-slate-900 shadow-2xl backdrop:bg-slate-950/45 [color-scheme:light]">
    <form onSubmit={submit} className="space-y-5 p-6">
      <header className="flex items-center justify-between gap-3"><h2 id="category-title" className="text-lg font-semibold">{category ? 'Editar tipo de entrada' : 'Nuevo tipo de entrada'}</h2>
        <button type="button" disabled={save.isPending} aria-label="Cerrar" onClick={onClose} className="rounded-lg p-2 hover:bg-slate-100"><X size={18} /></button></header>
      <label className="block text-sm font-medium">Nombre<input name="label" required minLength={2} maxLength={60} defaultValue={category?.label} placeholder="Ej. Estudiante" className={adminStyles.field} /></label>
      <label className="block text-sm font-medium">Descripción<textarea name="description" maxLength={180} defaultValue={category?.description} placeholder="Condiciones visibles al elegir la entrada" className={`${adminStyles.field} h-20 py-2`} /></label>
      <label className="block text-sm font-medium">Porcentaje del precio base<input name="percent" type="number" min="0" max="100" step="1" required defaultValue={category?.percent ?? 100} className={adminStyles.field} /></label>
      <fieldset>
        <legend className="font-semibold text-sm">Formatos aplicables</legend>
        <p className="mb-2 text-xs text-slate-600">Si dejas todos sin marcar, se aplica a cualquier formato.</p>
        <div className="flex flex-wrap gap-2">{formats.map(format => <label key={format} className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm">
          <input name="formats" value={format} type="checkbox" defaultChecked={category?.formats.includes(format)} className="accent-blue-600" />{formatLabels[format]}
        </label>)}</div>
      </fieldset>
      <label className="flex items-center gap-2 text-sm font-semibold"><input name="enabled" type="checkbox" defaultChecked={category?.enabled ?? true} className="accent-blue-600" /> Disponible al cotizar entradas</label>
      {save.isError && <p role="alert" className="text-sm text-rose-800">{save.error.message}</p>}
      <footer className="flex flex-wrap justify-end gap-3 border-t border-slate-200 pt-4">
        <button type="button" onClick={onClose} disabled={save.isPending} className={`${adminStyles.secondaryButton} border`}>Cancelar</button>
        <button type="submit" disabled={save.isPending} className={adminStyles.actionButton}>{save.isPending ? 'Guardando…' : 'Guardar tipo de entrada'}</button>
      </footer>
    </form>
  </dialog>;
}

function TariffConfigurator({ initial }: { initial: Tariffs }) {
  const client = useQueryClient();
  const categories = useQuery(categoriesQuery);
  const [section, setSection] = useState<'formats' | 'categories'>('formats');
  const [previewFormat, setPreviewFormat] = useState<ProjectionFormat>('TWO_D');
  const [editor, setEditor] = useState<CustomCategory | 'new'>();
  const [values, setValues] = useState({
    twoDCents: (initial.twoDCents / 100).toFixed(2), threeDCents: (initial.threeDCents / 100).toFixed(2), infinityCents: (initial.infinityCents / 100).toFixed(2),
    childPercent: String(initial.childPercent), seniorPercent: String(initial.seniorPercent),
  });
  const save = useMutation({
    mutationFn: saveTariffs,
    onSuccess: async () => {
      await Promise.all([client.invalidateQueries({ queryKey: tariffsQuery.queryKey }), client.invalidateQueries({ queryKey: ['ticket-rates'] })]);
    },
  });
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const price = (key: typeof formatPriceFields[ProjectionFormat]) => Math.round(Number(values[key]) * 100);
    const stored = {
      twoDCents: initial.twoDCents, threeDCents: initial.threeDCents, infinityCents: initial.infinityCents,
      childPercent: initial.childPercent, seniorPercent: initial.seniorPercent,
    };
    save.mutate(section === 'formats'
      ? { ...stored, twoDCents: price('twoDCents'), threeDCents: price('threeDCents'), infinityCents: price('infinityCents') }
      : { ...stored, childPercent: Number(values.childPercent), seniorPercent: Number(values.seniorPercent) });
  }
  const change = (key: keyof typeof values, value: string) => { save.reset(); setValues(current => ({ ...current, [key]: value })); };
  const preview = Math.round(Number(values[formatPriceFields[previewFormat]]) * 100);
  const base = [{ id: 'general', label: 'General', percent: 100 }, { id: 'child', label: 'Niños', percent: Number(values.childPercent) }, { id: 'senior', label: 'Adulto mayor', percent: Number(values.seniorPercent) }];
  const applicable = categories.data?.filter(category => category.enabled && (!category.formats.length || category.formats.includes(previewFormat))) ?? [];

  return <>
    <nav aria-label="Configurador de tarifas" className="flex flex-wrap gap-2 border-b border-slate-200">
      {([{ id: 'formats', label: 'Precios por formato', Icon: Film }, { id: 'categories', label: 'Tipos de entrada', Icon: Ticket }] as const).map(({ id, label, Icon }) =>
        <button key={id} type="button" aria-pressed={section === id} onClick={() => setSection(id)}
          className={`flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-semibold ${section === id ? 'border-blue-600 text-blue-800' : 'border-transparent text-slate-600 hover:text-blue-800'}`}><Icon size={16} />{label}</button>
      )}
    </nav>
    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.6fr)_minmax(17rem,1fr)]">
      <section className={sectionStyles}>
        {section === 'formats' ? <>
          <h2 className="font-semibold">Precio base sugerido</h2><p className="mt-1 text-sm text-slate-600">Al programar una función, CineTrux propone este importe según la versión elegida.</p>
          <form onSubmit={submit} className="mt-5 space-y-5">
            <div className="grid gap-3 sm:grid-cols-3">
              {formats.map(format => {
                const key = formatPriceFields[format];
                return <label key={format} className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm font-semibold">{formatLabels[format]} (S/)<input required type="number" min="0" max="1000" step="0.01" className={adminStyles.field} value={values[key]} onChange={event => change(key, event.target.value)} /></label>;
              })}
            </div>
            <button type="submit" className={adminStyles.actionButton} disabled={save.isPending}>{save.isPending ? 'Guardando…' : 'Guardar precios'}</button>
          </form>
        </> : <>
          <header className="flex flex-wrap items-center justify-between gap-3">
            <div><h2 className="font-semibold">Tipos de entrada</h2><p className="mt-1 text-sm text-slate-600">Define quién puede acceder a cada tarifa y en qué formatos se ofrece.</p></div>
            <button type="button" onClick={() => setEditor('new')} className={adminStyles.actionButton}><Plus size={16} /> Nuevo tipo</button>
          </header>
          <form onSubmit={submit} className="my-5 rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div className="flex items-center justify-between gap-3"><h3 className="text-sm font-semibold">Entradas base</h3><span className="text-xs text-slate-600">General · 100 %</span></div>
            <div className="my-3 grid gap-3 sm:grid-cols-2">{([{ key: 'childPercent', label: 'Niños' }, { key: 'seniorPercent', label: 'Adulto mayor' }] as const).map(({ key, label }) =>
              <label key={key} className="text-sm font-medium">{label} (%)<input required type="number" min="0" max="100" step="1" className={adminStyles.field} value={values[key]} onChange={event => change(key, event.target.value)} /></label>
            )}</div>
            <button type="submit" className={`${adminStyles.secondaryButton} border`} disabled={save.isPending}>{save.isPending ? 'Guardando…' : 'Guardar entradas base'}</button>
          </form>
          <h3 className="mb-2 text-sm font-semibold">Entradas personalizadas</h3>
          {categories.isPending ? <p role="status" className="text-sm text-slate-600">Cargando tipos de entrada…</p>
            : categories.isError ? <p role="alert" className="text-sm text-rose-800">{categories.error.message} <button type="button" className="underline" onClick={() => void categories.refetch()}>Reintentar</button></p>
            : !categories.data.length ? <p className="rounded-xl border border-dashed border-slate-300 p-4 text-sm text-slate-600">Crea un tipo para estudiantes, convenios u otras tarifas que necesites.</p>
            : <ul className="divide-y divide-slate-100">{categories.data.map(category => <li key={category.id} className="flex flex-wrap items-center gap-3 py-3">
              <div className="min-w-0 flex-1"><p className="font-semibold">{category.label}</p><p className="text-xs text-slate-600">{category.percent} % del precio base · {category.formats.length ? category.formats.map(format => formatLabels[format]).join(', ') : 'Todos los formatos'}</p></div>
              <span className={`rounded-full px-2 py-1 text-xs ${category.enabled ? 'bg-emerald-50 text-emerald-800' : 'bg-slate-100 text-slate-600'}`}>{category.enabled ? 'Activa' : 'Inactiva'}</span>
              <button type="button" aria-label={`Editar ${category.label}`} onClick={() => setEditor(category)} className="rounded-lg p-2 text-blue-800 hover:bg-blue-50"><Pencil size={16} /></button>
            </li>)}</ul>}
        </>}
        {save.isSuccess && <p role="status" className="mt-4 text-sm text-emerald-800">Tarifas guardadas.</p>}
        {save.isError && <p role="alert" className="mt-4 text-sm text-rose-800">{save.error.message}</p>}
      </section>
      <aside className={`${adminStyles.panel} xl:sticky xl:top-20`}>
        <header className="bg-[#0f2037] px-5 py-4 text-white"><h2 className="flex items-center gap-2 font-semibold"><Ticket size={17} /> Simulador de entradas</h2><p className="mt-1 text-xs text-slate-300">Importes estimados a partir del precio base sugerido.</p></header>
        <div className="p-5">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Formato del simulador">{formats.map(format =>
            <button key={format} type="button" aria-pressed={previewFormat === format} onClick={() => setPreviewFormat(format)}
              className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${previewFormat === format ? 'border-blue-300 bg-blue-50 text-blue-900' : 'border-slate-200 text-slate-600 hover:bg-slate-50'}`}>{formatLabels[format]}</button>
          )}</div>
          <dl className="mt-3 divide-y divide-slate-100">{[...base, ...applicable].map(item =>
            <div key={item.id} className="flex items-center justify-between gap-2 py-3 text-sm"><dt className="text-slate-700">{item.label}</dt><dd className="font-semibold tabular-nums">{soles.format(Math.round(preview * item.percent / 100) / 100)}</dd></div>
          )}</dl>
        </div>
      </aside>
    </div>
    {editor && <CategoryEditor category={editor === 'new' ? undefined : editor} onClose={() => setEditor(undefined)} />}
  </>;
}

export function AdminTicketTariffsPage() {
  const tariffs = useQuery(tariffsQuery);
  return <div className={adminStyles.page}>
    <AdminPageHeader eyebrow="Gestión del cine" title="Precios y tarifas" description="Define precios por formato y configura los tipos de entrada que se ofrecen al público." />
    {tariffs.isPending ? <p role="status">Cargando tarifas…</p> : tariffs.isError ? <p role="alert">{tariffs.error.message} <button type="button" className="underline" onClick={() => void tariffs.refetch()}>Reintentar</button></p> : <TariffConfigurator initial={tariffs.data} />}
  </div>;
}
