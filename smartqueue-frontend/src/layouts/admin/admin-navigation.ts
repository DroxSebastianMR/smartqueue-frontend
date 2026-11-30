import { Activity, BrainCircuit, Building2, CalendarDays, ChartNoAxesCombined, Film, LayoutDashboard, Popcorn, Settings, ShieldCheck, Tag, Ticket, UsersRound, type LucideIcon } from 'lucide-react';
import { PATHS } from '@/app/router/constants/paths';

type Entry = { label: string; to?: string; links?: Entry[] };
export type AdminModule = Entry & { id: string; icon: LucideIcon };

export const adminNavigation: { title: string; modules: AdminModule[] }[] = [
  { title: 'General', modules: [
    { id: 'overview', label: 'Resumen general', icon: LayoutDashboard, to: PATHS.ADMIN },
  ] },
  { title: 'Gestión del cine', modules: [
    { id: 'catalog', label: 'Cartelera', icon: Film, to: PATHS.ADMIN_CATALOG },
    { id: 'cinemas', label: 'Cines y sedes', icon: Building2, to: PATHS.ADMIN_CINEMAS },
    { id: 'showtimes', label: 'Funciones y horarios', icon: CalendarDays, to: PATHS.ADMIN_SHOWTIMES },
    { id: 'pricing', label: 'Precios y tarifas', icon: Tag, to: PATHS.ADMIN_TARIFFS },
  ] },
  { title: 'Gestión comercial', modules: [
    { id: 'sales', label: 'Reservas y ventas', icon: Ticket, to: PATHS.ADMIN_SALES },
    { id: 'concessions', label: 'Dulcería', icon: Popcorn, to: PATHS.ADMIN_CONCESSIONS },
    { id: 'reports', label: 'Reportes', icon: ChartNoAxesCombined, to: PATHS.ADMIN_REPORTS },
  ] },
  { title: 'Tecnología e infraestructura', modules: [
    { id: 'system', label: 'Monitoreo del sistema', icon: Activity, links: [
      { label: 'Estado de servicios', to: `${PATHS.ADMIN}#estado-de-servicios` },
      { label: 'Rendimiento y saturación', to: PATHS.MONITORING_SATURATION },
      { label: 'Eventos e incidencias' },
    ] },
    { id: 'smartqueue', label: 'SmartQueue ML', icon: BrainCircuit, links: [
      { label: 'Eventos de alta demanda' },
      { label: 'Control de admisión', to: PATHS.MONITORING },
      { label: 'Analítica de cola', to: PATHS.MONITORING_ANALYTICS },
      { label: 'Decisiones registradas', to: PATHS.MONITORING_DECISIONS },
      { label: 'Experimentos ML', to: PATHS.MONITORING_EXPERIMENTS },
      { label: 'Historial de corridas', to: `${PATHS.MONITORING_EXPERIMENTS}#historial-de-corridas` },
    ] },
  ] },
  { title: 'Administración', modules: [
    { id: 'users', label: 'Usuarios y permisos', icon: UsersRound, links: [
      { label: 'Usuarios' }, { label: 'Roles y permisos' },
    ] },
    { id: 'audit', label: 'Auditoría', icon: ShieldCheck, links: [
      { label: 'Historial de modificaciones' },
    ] },
    { id: 'settings', label: 'Configuración', icon: Settings, links: [
      { label: 'Configuración general' }, { label: 'Parámetros operativos' }, { label: 'Integraciones' },
    ] },
  ] },
];

function destinations(entry: Entry): { label: string; to: string }[] {
  return entry.to ? [{ label: entry.label, to: entry.to }] : (entry.links ?? []).flatMap(destinations);
}

const modules = adminNavigation.flatMap(section => section.modules);
const links = modules.flatMap(module => destinations(module).map(link => ({ ...link, module })));

export function resolveAdminLocation(pathname: string, hash: string) {
  const page = pathname + hash;
  return links.find(link => link.to === page) ?? links.find(link => link.to === pathname)
    ?? (pathname.startsWith(`${PATHS.ADMIN_CINEMAS}/`) ? links.find(link => link.to === PATHS.ADMIN_CINEMAS) : undefined);
}
