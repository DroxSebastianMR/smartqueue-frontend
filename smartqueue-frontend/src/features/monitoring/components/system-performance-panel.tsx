import { useQuery } from '@tanstack/react-query';
import { Activity, Database, Gauge, Layers3, MemoryStick, Server, Workflow } from 'lucide-react';
import { AdminStatCard } from '@/features/admin/components';
import { adminStyles } from '@/features/admin/constants/admin-styles';
import { monitoringService, type SystemProbe, type SystemSnapshot } from '../services/monitoring.service';
import { LivePercentageChart, monitorPercent, telemetryTime } from './live-percentage-chart';

const services = [
  { key: 'api', label: 'Backend NestJS', icon: Server },
  { key: 'database', label: 'PostgreSQL', icon: Database },
  { key: 'redis', label: 'Redis', icon: Layers3 },
  { key: 'ml', label: 'Servicio de inferencia', icon: Workflow },
] as const;
const statusCopy: Record<SystemProbe['state'], { label: string; style: string }> = {
  online: { label: 'Operativo', style: 'bg-emerald-50 text-emerald-800' },
  offline: { label: 'Sin respuesta', style: 'bg-rose-50 text-rose-800' },
  degraded: { label: 'Modelo sin cargar', style: 'bg-amber-50 text-amber-800' },
  disabled: { label: 'Caché local', style: 'bg-slate-100 text-slate-700' },
};

function ServiceMatrix({ history }: { history: SystemSnapshot['history'] }) {
  const latest = history.at(-1);
  return <section className={`${adminStyles.panel} p-4 sm:p-6`}>
    <h2 className="font-semibold text-slate-900">Estado de servicios</h2>
    <p className="mt-1 text-sm text-slate-600">Disponibilidad observada en las últimas {history.length} comprobaciones del backend.</p>
    <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {services.map(({ key, label, icon: Icon }) => {
        const current = latest?.[key];
        const status = current && statusCopy[current.state];
        const checks = history.filter(sample => sample[key].state !== 'disabled');
        const onlinePercent = checks.length ? checks.filter(sample => sample[key].state === 'online').length / checks.length * 100 : null;
        return <article key={key} className="min-w-0 rounded-lg border border-slate-200 p-3">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900"><Icon size={17} aria-hidden="true" className="shrink-0 text-blue-700" />{label}</h3>
          <p className={`mt-2 inline-flex rounded-full px-2 py-1 text-xs font-semibold ${status?.style ?? 'bg-slate-100 text-slate-700'}`}>{status?.label ?? 'Esperando medición'}</p>
          <p className="mt-3 text-lg font-semibold text-slate-900">{monitorPercent(onlinePercent)}</p>
          <p className="text-xs text-slate-600">{current?.latencyMs != null ? `Última respuesta: ${current.latencyMs} ms` : key === 'api' ? 'Respuesta del monitor' : 'Sin latencia medida'}</p>
        </article>;
      })}
    </div>
  </section>;
}

export function SystemPerformancePanel() {
  const query = useQuery({
    queryKey: ['monitoring', 'system'],
    queryFn: monitoringService.system,
    refetchInterval: 5_000,
    retry: false,
  });
  const snapshot = query.data;
  const history = snapshot?.history ?? [];
  const latest = history.at(-1);
  const redis = latest?.redis;
  const redisMemory = redis?.memoryBytes != null ? `${(redis.memoryBytes / 1_048_576).toFixed(1)} MiB` : '—';
  return <div className="space-y-4">
    {query.isPending && <p className={`${adminStyles.panel} p-4 text-sm text-slate-600`} role="status">Consultando el estado de los servicios…</p>}
    {query.isError && <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900" role="alert">
      <p>No se pudo consultar el backend. {snapshot && 'Se muestran las últimas mediciones recibidas.'}</p>
      <button type="button" onClick={() => void query.refetch()} className="font-semibold underline">Reintentar</button>
    </div>}
    {snapshot && <>
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
        <span className="inline-flex items-center gap-2 font-semibold"><Activity size={15} className="text-blue-700" /> Actualización cada {snapshot.intervalMs / 1_000} s</span>
        {latest && <span>Última medición {telemetryTime.format(new Date(latest.at))} · Hora de Lima</span>}
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <AdminStatCard label="Actividad del backend" value={monitorPercent(latest?.eventLoopPercent)} detail="Utilización del bucle de eventos de Node.js" icon={<Gauge />} />
        <AdminStatCard label="Memoria de Node.js" value={monitorPercent(latest?.heapPercent)} detail="Heap usado respecto a su límite" icon={<MemoryStick />} tone="amber" />
        <AdminStatCard label="Memoria de Redis" value={redis?.memoryPercent != null ? monitorPercent(redis.memoryPercent) : redisMemory}
          detail={redis?.memoryPercent != null ? `${redisMemory} en uso` : redis?.memoryBytes != null ? 'Sin cuota de memoria configurada' : 'Esperando una medición de Redis'} icon={<Layers3 />} tone="slate" />
        <AdminStatCard label="Backend activo" value={`${Math.floor(snapshot.uptimeSeconds / 60)} min`} detail="Desde el último arranque del proceso" icon={<Server />} tone="green" />
      </div>
      <ServiceMatrix history={history} />
      <LivePercentageChart title="Saturación del backend en tiempo real"
        description="Actividad de Node.js y memoria utilizada. El gráfico muestra los últimos cinco minutos disponibles."
        times={history.map(point => point.at)}
        series={[
          { label: 'Bucle de eventos', color: '#2563eb', values: history.map(point => point.eventLoopPercent) },
          { label: 'Memoria del heap', color: '#0f766e', dashed: true, values: history.map(point => point.heapPercent) },
        ]} />
    </>}
  </div>;
}
