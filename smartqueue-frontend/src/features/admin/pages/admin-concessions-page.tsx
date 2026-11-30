import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Eye, Layers, Pencil, Plus, Popcorn } from 'lucide-react';
import { AdminPageHeader, AdminStatCard } from '../components';
import { AdminCommercialEmpty, AdminCommercialTable } from '../components/admin-commercial-table';
import { AdminConcessionEditor, type ConcessionEditor } from '../components/admin-concession-editor';
import { adminStyles } from '../constants/admin-styles';
import { adminConcessionsQuery, commercialMoney } from '../services/admin-commercial.service';

export function AdminConcessionsPage() {
  const [tab, setTab] = useState<'product' | 'category'>('product');
  const [editor, setEditor] = useState<ConcessionEditor>();
  const [notice, setNotice] = useState('');
  const [search, setSearch] = useState('');
  const [categoryCode, setCategoryCode] = useState('');
  const query = useQuery(adminConcessionsQuery);
  const catalog = query.data;
  const productTab = tab === 'product';
  const categories = catalog?.categories ?? [];
  const names = new Map(categories.map(category => [category.code, category.name]));
  const products = catalog?.products.filter(product =>
    (!categoryCode || product.category === categoryCode) &&
    product.name.toLocaleLowerCase('es').includes(search.trim().toLocaleLowerCase('es')),
  ) ?? [];

  function open(value: ConcessionEditor) { setNotice(''); setEditor(value); }

  return <main className={`${adminStyles.page} [color-scheme:light]`}>
    <AdminPageHeader eyebrow="Gestión comercial" title="Dulcería" description="Administra los productos, las categorías y la publicación del menú."
      actions={catalog && <button type="button" className={adminStyles.actionButton} onClick={() => open(productTab && categories.length ? { kind: 'product' } : { kind: 'category' })}>
        <Plus size={17} />{productTab && categories.length ? 'Nuevo producto' : 'Nueva categoría'}
      </button>} />
    {notice && <p role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{notice}</p>}
    {query.isPending && <AdminCommercialEmpty><p role="status">Cargando catálogo de dulcería…</p></AdminCommercialEmpty>}
    {query.isError && <AdminCommercialEmpty><p role="alert">{query.error.message}</p><button type="button" className="mt-3 font-semibold text-blue-700" onClick={() => void query.refetch()}>Reintentar</button></AdminCommercialEmpty>}
    {catalog && <>
      <div className="grid gap-3 sm:grid-cols-3">
        <AdminStatCard label="Productos registrados" value={catalog.products.length} icon={<Popcorn />} />
        <AdminStatCard label="Visibles al público" value={catalog.products.filter(product => product.available).length} icon={<Eye />} tone="green" />
        <AdminStatCard label="Categorías" value={categories.length} icon={<Layers />} tone="slate" />
      </div>
      <div className={`${adminStyles.panel} flex flex-wrap items-end gap-3 p-3`}>
        <div role="group" aria-label="Vistas de dulcería" className="flex rounded-lg bg-slate-100 p-1">
          {(['product', 'category'] as const).map(view => <button type="button" key={view} aria-pressed={view === tab} onClick={() => setTab(view)}
            className={`rounded-md px-3 py-2 text-sm font-semibold ${view === tab ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}>
            {view === 'product' ? 'Productos' : 'Categorías'}
          </button>)}
        </div>
        {productTab && <>
          <label className="min-w-44 flex-1 text-xs font-medium text-slate-600">Buscar producto<input type="search" value={search} onChange={event => setSearch(event.target.value)} className={adminStyles.field} /></label>
          <label className="min-w-44 text-xs font-medium text-slate-600">Categoría<select value={categoryCode} onChange={event => setCategoryCode(event.target.value)} className={adminStyles.field}>
            <option value="">Todas las categorías</option>{categories.map(category => <option key={category.code} value={category.code}>{category.name}</option>)}
          </select></label>
        </>}
      </div>
      {productTab && (products.length ? <AdminCommercialTable title="Catálogo de productos" description={`${products.length} de ${catalog.products.length} productos`}
        columns={['Producto', 'Categoría', 'Precio', 'Publicación', 'Prioridad', 'Acciones']}>
        {products.map(product => <tr key={product.id} className="hover:bg-slate-50">
          <td><div className="flex items-center gap-3">
            {product.imageUrl ? <img src={product.imageUrl} alt="" loading="lazy" referrerPolicy="no-referrer" className="size-10 rounded-lg bg-slate-100 object-cover" />
              : <span className="grid size-10 place-items-center rounded-lg bg-blue-50 text-blue-700"><Popcorn size={17} /></span>}
            <div><p className="font-semibold text-slate-900">{product.name}</p>{product.description && <p className="max-w-48 truncate text-xs text-slate-600" title={product.description}>{product.description}</p>}</div>
          </div></td>
          <td>{names.get(product.category) ?? product.category}</td><td>{commercialMoney(product.priceCents, product.currency)}</td>
          <td><span className={`rounded-full px-2.5 py-1 text-xs font-medium ${product.available ? 'bg-emerald-50 text-emerald-800' : 'bg-slate-100 text-slate-700'}`}>
            {product.available ? 'Visible' : 'Oculto'}{product.featured && ' · Destacado'}</span></td>
          <td>{product.priority}</td><td><button type="button" className="inline-flex items-center gap-1.5 rounded-md px-2 py-1.5 font-medium text-blue-700 hover:bg-blue-50"
            aria-label={`Editar ${product.name}`} onClick={() => open({ kind: 'product', product })}><Pencil size={15} /> Editar</button></td>
        </tr>)}
      </AdminCommercialTable> : <AdminCommercialEmpty>{catalog.products.length ? 'La búsqueda no encontró productos.' : 'Todavía no hay productos registrados.'}</AdminCommercialEmpty>)}
      {!productTab && (categories.length ? <AdminCommercialTable title="Categorías de dulcería"
        description="Estas categorías organizan los productos y funcionan como filtros del menú público." columns={['Categoría', 'Productos', 'Acciones']}>
        {categories.map(category => <tr key={category.code} className="hover:bg-slate-50">
          <td className="font-semibold text-slate-900">{category.name}</td>
          <td>{catalog.products.filter(product => product.category === category.code).length}</td>
          <td><button type="button" className="inline-flex items-center gap-1.5 rounded-md px-2 py-1.5 font-medium text-blue-700 hover:bg-blue-50"
            aria-label={`Editar ${category.name}`} onClick={() => open({ kind: 'category', category })}><Pencil size={15} /> Editar</button></td>
        </tr>)}
      </AdminCommercialTable> : <AdminCommercialEmpty>Todavía no hay categorías registradas.</AdminCommercialEmpty>)}
    </>}
    {editor && <AdminConcessionEditor editor={editor} categories={categories} onClose={() => setEditor(undefined)}
      onSaved={() => { setNotice(editor.kind === 'product' ? 'Producto guardado.' : 'Categoría guardada.'); setEditor(undefined); }} />}
  </main>;
}
