import { useState } from 'react';
import { ArrowLeft, ChevronRight, Menu, PanelLeftClose, PanelLeftOpen, X } from 'lucide-react';
import { AdminSidebar } from './admin-sidebar';
import { resolveAdminLocation } from './admin-navigation';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { BrandLogo } from '@/shared/components/brand-logo';
import { PATHS } from '@/app/router/constants/paths';

export function AdminLayout() {
  const { pathname, hash } = useLocation();
  const [compact, setCompact] = useState(false);
  const [mobile, setMobile] = useState(false);
  const current = resolveAdminLocation(pathname, hash);
  const legacyMonitoring = pathname.startsWith(PATHS.MONITORING);
  return (
    <div className="min-h-screen bg-[#F4F6FA] text-[#1E293B] lg:flex">
      {mobile && <button type="button" aria-label="Cerrar navegación" className="fixed inset-0 z-30 bg-slate-900/45 lg:hidden" onClick={() => setMobile(false)} />}
      <aside id="admin-navigation" className={`${mobile ? 'flex' : 'hidden'} fixed inset-y-0 left-0 z-40 w-[min(19rem,calc(100vw_-_2rem))] shrink-0 flex-col overflow-y-auto bg-[#0F2037] px-3 py-5 text-white lg:sticky lg:top-0 lg:flex lg:h-screen ${compact ? 'lg:w-[72px]' : 'lg:w-64'}`}>
        <div className="mb-8 flex items-center justify-between gap-2 px-2"><BrandLogo compact={compact && !mobile} />
          <button type="button" aria-label="Cerrar navegación" className="rounded p-2 hover:bg-white/10 lg:hidden" onClick={() => setMobile(false)}><X size={18} /></button>
        </div>
        <AdminSidebar current={current} compact={compact && !mobile} onExpand={() => setCompact(false)} onNavigate={() => setMobile(false)} />
      </aside>
      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-20 flex min-h-16 items-center gap-3 border-b border-slate-200 bg-white px-4 sm:px-6">
          <button type="button" aria-controls="admin-navigation" aria-expanded={mobile} aria-label="Abrir menú" className="rounded-lg p-2 hover:bg-slate-100 lg:hidden" onClick={() => setMobile(true)}><Menu size={20} /></button>
          <button type="button" aria-controls="admin-navigation" aria-expanded={!compact} aria-label={compact ? 'Expandir menú' : 'Colapsar menú'} className="hidden rounded-lg p-2 hover:bg-slate-100 lg:inline-flex" onClick={() => setCompact(!compact)}>
            {compact ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
          </button>
          <nav aria-label="Ruta de navegación" className="flex min-w-0 items-center gap-2 text-sm">
            <Link to={PATHS.ADMIN} className="font-semibold">Administración</Link>
            <ChevronRight size={14} className="shrink-0 text-slate-500" />
            {current && current.module.label !== current.label && <><span className="hidden text-slate-500 md:inline">{current.module.label}</span><ChevronRight size={14} className="hidden shrink-0 text-slate-500 md:block" /></>}
            <span className="truncate text-slate-500" aria-current="page">{current?.label}</span>
          </nav>
          <Link to="/" className="ml-auto inline-flex shrink-0 items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm hover:bg-slate-50" aria-label="Volver a CineTrux"><ArrowLeft size={16} /><span className="hidden sm:inline">CineTrux</span></Link>
        </header>
        <main className={legacyMonitoring ? 'min-h-screen bg-[#07111f] text-slate-100' : undefined}><Outlet /></main>
      </div>
    </div>
  );
}
