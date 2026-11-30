import { useEffect, useRef, type FormEvent } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { X } from 'lucide-react';
import { adminStyles } from '../constants/admin-styles';
import { adminConcessionsQuery, saveConcession, saveConcessionCategory, type AdminConcession, type ConcessionCategory } from '../services/admin-commercial.service';

export type ConcessionEditor = { kind: 'product'; product?: AdminConcession } | { kind: 'category'; category?: ConcessionCategory };

export function AdminConcessionEditor({ editor, categories, onClose, onSaved }: {
  editor: ConcessionEditor;
  categories: ConcessionCategory[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const client = useQueryClient();
  const dialog = useRef<HTMLDialogElement>(null);
  const product = editor.kind === 'product' ? editor.product : undefined;
  const subject = editor.kind === 'product' ? 'producto' : 'categoría';
  const editing = editor.kind === 'product' ? !!editor.product : !!editor.category;
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  const save = useMutation({
    mutationFn: async (fields: FormData) => {
      const name = String(fields.get('name')).trim();
      if (editor.kind === 'category') return saveConcessionCategory(name, editor.category?.code);
      return saveConcession({
        name,
        description: String(fields.get('description')).trim() || null,
        imageUrl: String(fields.get('imageUrl')).trim() || null,
        category: String(fields.get('category')),
        priceCents: Math.round(Number(fields.get('price')) * 100),
        priority: Number(fields.get('priority')),
        available: fields.has('available'),
        featured: fields.has('featured'),
      }, product?.id);
    },
    onSuccess: async () => {
      await Promise.all([
        client.invalidateQueries({ queryKey: adminConcessionsQuery.queryKey }),
        client.invalidateQueries({ queryKey: ['concessions'] }),
      ]);
      onSaved();
    },
  });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    save.mutate(new FormData(event.currentTarget));
  }

  return <dialog ref={dialog} aria-labelledby="concession-editor-heading"
    onCancel={event => { event.preventDefault(); if (!save.isPending) onClose(); }}
    className="m-auto max-h-[calc(100dvh_-_2rem)] w-[calc(100%_-_2rem)] max-w-xl rounded-xl bg-white text-slate-900 shadow-xl backdrop:bg-slate-950/45 [color-scheme:light]">
    <form onSubmit={submit} className="space-y-4 p-5 sm:p-6">
      <header className="flex items-center justify-between gap-3">
        <h2 id="concession-editor-heading" className="text-lg font-semibold">{editing ? `Editar ${subject}` : editor.kind === 'product' ? 'Nuevo producto' : 'Nueva categoría'}</h2>
        <button type="button" className="rounded-lg p-2 hover:bg-slate-100" aria-label="Cerrar" disabled={save.isPending} onClick={onClose}><X size={18} /></button>
      </header>
      <label className="block text-sm font-medium">Nombre<input name="name" required minLength={2} maxLength={editor.kind === 'product' ? 100 : 60}
        defaultValue={editor.kind === 'product' ? product?.name : editor.category?.name} className={adminStyles.field} /></label>
      {editor.kind === 'product' && <>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="text-sm font-medium">Categoría<select name="category" required defaultValue={product?.category ?? ''} className={adminStyles.field}>
            <option value="" disabled>Selecciona una categoría</option>
            {categories.map(category => <option key={category.code} value={category.code}>{category.name}</option>)}
          </select></label>
          <label className="text-sm font-medium">Precio ({product?.currency ?? 'PEN'})<input name="price" type="number" min="0" max="10000" step="0.01" required defaultValue={product ? product.priceCents / 100 : undefined} className={adminStyles.field} /></label>
        </div>
        <label className="block text-sm font-medium">Descripción<textarea name="description" maxLength={500} defaultValue={product?.description ?? ''} className={`${adminStyles.field} h-20 py-2`} /></label>
        <div className="grid gap-4 sm:grid-cols-[1fr_9rem]">
          <label className="text-sm font-medium">URL de imagen<input name="imageUrl" type="url" maxLength={2048} defaultValue={product?.imageUrl ?? ''} placeholder="https://" className={adminStyles.field} /></label>
          <label className="text-sm font-medium">Prioridad<input name="priority" type="number" min="0" max="9999" required defaultValue={product?.priority ?? 0} className={adminStyles.field} /></label>
        </div>
        <p className="text-xs text-slate-600">Dentro de cada grupo de destacados, los números menores aparecen primero.</p>
        <div className="flex flex-wrap gap-x-5 gap-y-3 rounded-lg bg-slate-50 p-3 text-sm">
          <label className="flex items-center gap-2"><input type="checkbox" name="available" defaultChecked={product?.available ?? true} className="accent-blue-600" /> Visible en el menú público</label>
          <label className="flex items-center gap-2"><input type="checkbox" name="featured" defaultChecked={product?.featured} className="accent-blue-600" /> Destacado</label>
        </div>
      </>}
      {save.isError && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-800">{save.error.message}</p>}
      <footer className="flex flex-wrap justify-end gap-3 border-t border-slate-200 pt-4">
        <button type="button" onClick={onClose} disabled={save.isPending} className={`${adminStyles.secondaryButton} border`}>Cancelar</button>
        <button type="submit" disabled={save.isPending} className={`${adminStyles.actionButton} disabled:opacity-60`}>{save.isPending ? 'Guardando…' : 'Guardar cambios'}</button>
      </footer>
    </form>
  </dialog>;
}
