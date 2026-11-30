import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { Link } from 'react-router-dom';
import { adminNavigation, type AdminModule, type resolveAdminLocation } from './admin-navigation';

type Props = {
  current?: ReturnType<typeof resolveAdminLocation>;
  compact: boolean;
  onExpand: () => void;
  onNavigate: () => void;
};

const row = 'flex min-h-9 w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-blue-300';

export function AdminSidebar({ current, compact, onExpand, onNavigate }: Props) {
  const [expanded, setExpanded] = useState<Record<string, { open: boolean; route?: string }>>({});

  function children(links: NonNullable<AdminModule['links']>) {
    return <ul className="ml-4 space-y-1 border-l border-slate-600/70 pl-2">
      {links.map(link => <li key={link.label}>
        {link.links ? <><p className="px-2 py-1.5 text-xs font-medium text-slate-300">{link.label}</p>{children(link.links)}</>
          : link.to ? <Link to={link.to} onClick={onNavigate} aria-current={current?.to === link.to ? 'page' : undefined}
              className={`block rounded-md px-2 py-1.5 text-[13px] focus-visible:outline-2 focus-visible:outline-blue-300 ${current?.to === link.to ? 'bg-blue-600 font-semibold text-white' : 'text-slate-200 hover:bg-white/10'}`}>{link.label}</Link>
            : <span className="flex items-center justify-between gap-1.5 px-2 py-1.5 text-[13px] text-slate-300">
              <span>{link.label}</span><span className="shrink-0 rounded bg-white/10 px-1 text-[9px] leading-4 text-slate-300">Pendiente</span>
            </span>}
      </li>)}
    </ul>;
  }

  return <nav aria-label="Navegación administrativa" className="space-y-4">
    {adminNavigation.map(section => <section key={section.title} className="border-b border-white/10 pb-3 last:border-0">
      <h2 className={compact ? 'sr-only' : 'mb-1 px-2.5 text-[10px] font-semibold uppercase tracking-wider text-slate-300'}>{section.title}</h2>
      <ul className="space-y-1">
        {section.modules.map(module => {
          const active = current?.module.id === module.id;
          const preference = expanded[module.id];
          const open = preference?.open || (active && preference?.route !== current?.to);
          const style = `${row} ${active ? 'bg-blue-500/20 font-semibold text-white' : 'text-slate-200 hover:bg-white/10'} ${compact ? 'justify-center' : ''}`;
          const Icon = module.icon;
          const label = <><Icon aria-hidden="true" size={18} className="shrink-0" /><span className={compact ? 'sr-only' : 'flex-1'}>{module.label}</span></>;
          return <li key={module.id}>
            {module.to ? <Link to={module.to} title={module.label} onClick={onNavigate} aria-current={active ? 'page' : undefined} className={style}>{label}</Link>
              : <><button type="button" className={style} title={module.label}
                aria-expanded={!compact && open} aria-controls={`submenu-${module.id}`}
                onClick={() => {
                  if (compact) onExpand();
                  setExpanded(previous => ({ ...previous, [module.id]: { open: compact || !open, route: current?.to } }));
                }}>
                {label}{!compact && <ChevronDown size={14} aria-hidden="true" className={`shrink-0 motion-safe:transition-transform ${open ? '' : '-rotate-90'}`} />}
              </button>
              <div id={`submenu-${module.id}`} hidden={compact || !open} className="pb-1">{children(module.links ?? [])}</div></>}
          </li>;
        })}
      </ul>
    </section>)}
  </nav>;
}
