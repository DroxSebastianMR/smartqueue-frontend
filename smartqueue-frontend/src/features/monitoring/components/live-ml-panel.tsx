import { useState, type FormEvent } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Activity, Gauge, Play, ScanLine, UsersRound } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { AdminStatCard } from '@/features/admin/components';
import { adminStyles } from '@/features/admin/constants/admin-styles';
import { useMonitoringPage } from '../hooks/use-monitoring-page';
import { monitoringService } from '../services/monitoring.service';
import type { MonitoringView } from '../types/monitoring-view.type';
import { LivePercentageChart, monitorPercent, telemetryTime } from './live-percentage-chart';
import { MonitoringContent } from './monitoring-content';

const additionalViews = {
  analytics: 'Analítica de cola',
  decisions: 'Decisiones registradas',
  experiments: 'Comparación de corridas',
  saturation: 'Capacidad de admisión',
} as const;

function isDetailView(value: string | null): value is keyof typeof additionalViews {
  return value !== null && Object.hasOwn(additionalViews, value);
}

export function LiveMlPanel() {
  const [search, setSearch] = useSearchParams();
  const detail = search.get('vista');
  const view: MonitoringView = isDetailView(detail) ? detail : 'summary';
  const monitor = useMonitoringPage(view);
  const client = useQueryClient();
  const [count, setCount] = useState('1000');
  const run = monitor.run;
  const running = monitor.runs.some(item => item.generatorVersion === 'admin-live-demo-v1' && item.status === 'RUNNING' &&
    Date.now() - new Date(item.startedAt).getTime() < 120_000);
  const simulated = run?.generatorVersion === 'admin-live-demo-v1';
  const history = monitor.history;
  const prediction = monitor.prediction;
  const kpis = monitor.dashboard?.kpis;
  const start = useMutation({
    mutationFn: monitoringService.startLive,
    onSuccess: async result => {
      setSearch({ tab: 'ml', runId: result.id });
      await client.invalidateQueries({ queryKey: ['monitoring'] });
    },
  });

  function launch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    start.mutate(Number(count));
  }

  function chooseDetail(next: string) {
    setSearch(previous => {
      const params = new URLSearchParams(previous);
      if (next) params.set('vista', next);
      else params.delete('vista');
      return params;
    });
  }

  return <div className="space-y-4 [color-scheme:light]">
    <section className={`${adminStyles.panel} grid gap-4 p-4 sm:p-6 lg:grid-cols-[1fr_auto] lg:items-end`}>
      <div>
        <h2 className="font-semibold text-slate-900">Prueba predictiva de SmartQueue ML</h2>
        <p className="mt-1 max-w-prose text-sm text-slate-600">Genera entre 5 y 1.000 participantes en una cola de laboratorio. El modelo estima el riesgo en cinco ventanas de 10 segundos.</p>
        {(running || start.isPending) && <p role="status" className="mt-2 font-medium text-blue-700">Simulación en curso. Las ventanas se grafican a medida que se completan.</p>}
        {start.isError && <p role="alert" className="mt-2 text-sm text-rose-800">{start.error.message}</p>}
      </div>
      <form onSubmit={launch} className="flex flex-wrap items-end gap-3">
        <label className="w-36 text-sm font-medium text-slate-800">Usuarios simulados
          <input className={adminStyles.field} type="number" min={5} max={1000} step={1} required value={count}
            onChange={event => setCount(event.target.value)} />
        </label>
        <button type="submit" disabled={start.isPending || running} className={`${adminStyles.actionButton} min-h-11 disabled:opacity-60`}>
          <Play size={16} /> {start.isPending ? 'Iniciando…' : 'Iniciar prueba'}
        </button>
      </form>
    </section>
    <section className={`${adminStyles.panel} flex flex-wrap items-end gap-3 p-4`}>
      <label className="min-w-52 flex-1 text-sm font-medium text-slate-800">Corrida
        <select className={adminStyles.field} value={monitor.selectedRunId ?? ''} onChange={event => monitor.selectRun(event.target.value)}>
          <option value="">Última corrida</option>
          {monitor.runs.map(item => <option key={item.id} value={item.id}>
            {item.generatorVersion === 'admin-live-demo-v1' ? 'Laboratorio web' : 'Experimento'} · {item.controlMode} · {new Date(item.startedAt).toLocaleString('es-PE', { timeZone: 'America/Lima' })}
          </option>)}
        </select>
      </label>
      {run && <p className="rounded-lg bg-blue-50 px-3 py-2 text-sm font-semibold text-blue-800" role="status">
        {monitor.status?.label}{simulated ? ` · ${history.length} de 5 ventanas` : ''}
      </p>}
    </section>
    {monitor.isError && <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900">No se pudo cargar la corrida. Comprueba la sesión y el estado de los servicios.</p>}
    {!monitor.isError && (monitor.isLoading || !kpis) && <p role="status" className={`${adminStyles.panel} p-4 text-sm text-slate-600`}>
      {monitor.isLoading ? 'Cargando telemetría…' : monitor.message ?? 'Esperando la primera ventana de la corrida.'}
    </p>}
    {kpis && <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <AdminStatCard label="Riesgo de saturación" value={monitorPercent(prediction?.riskScore == null ? null : prediction.riskScore * 100)}
        detail={prediction?.fallbackUsed ? `Modo reactivo · ${monitor.fallback}` : prediction?.horizonSeconds ? `Horizonte de ${prediction.horizonSeconds} s · ${prediction.modelVersion}` : 'Esperando una predicción'} icon={<Gauge />} tone="amber" />
      <AdminStatCard label="Ocupación de cupos" value={monitorPercent(kpis.currentLimit > 0 ? kpis.activeBuyers / kpis.currentLimit * 100 : null)}
        detail={`${kpis.activeBuyers} participantes activos · ${kpis.currentLimit} cupos`} icon={<Activity />} />
      <AdminStatCard label="Participantes en cola" value={kpis.waiting} detail="Esperando admisión" icon={<UsersRound />} />
      <AdminStatCard label={simulated ? 'Compras simuladas' : 'Compras completadas'} value={kpis.completed}
        detail={prediction?.responseMs == null ? 'Inferencia pendiente' : `Respuesta de inferencia: ${prediction.responseMs} ms`} icon={<ScanLine />} tone="green" />
    </div>}
    <LivePercentageChart title="Predicción y saturación por ventana"
      description="El riesgo predicho y la ocupación observada tienen la misma escala. Una ventana sin inferencia válida deja un espacio en la serie de predicción."
      times={history.map(point => point.windowEnd)}
      series={[
        { label: 'Riesgo predicho', color: '#7c3aed', values: history.map(point => point.prediction?.riskScore == null || point.prediction.fallbackUsed ? null : point.prediction.riskScore * 100) },
        { label: 'Cupos ocupados al cierre', color: '#0f766e', dashed: true, values: history.map(point => point.admissionLimit > 0 ? point.activeBuyers / point.admissionLimit * 100 : null) },
      ]} />
    {history.length > 0 && <section className={`${adminStyles.panel} p-4 sm:p-6`}>
      <h2 className="font-semibold text-slate-900">Ventanas recientes</h2>
      <ul className="mt-3 divide-y divide-slate-100 text-sm text-slate-700">
        {history.slice(-5).reverse().map(point => <li key={point.id} className="flex flex-wrap justify-between gap-2 py-2">
          <span>{telemetryTime.format(new Date(point.windowEnd))} · {point.arrivalRate.toFixed(1)} llegadas/s</span>
          <span>{point.prediction?.riskScore == null || point.prediction.fallbackUsed ? 'Sin predicción válida' : monitorPercent(point.prediction.riskScore * 100)}</span>
        </li>)}
      </ul>
    </section>}
    {run && <section className={`${adminStyles.panel} space-y-4 p-4 sm:p-6`}>
      <label className="block max-w-xs text-sm font-medium text-slate-800">Análisis de la corrida
        <select className={adminStyles.field} value={view === 'summary' ? '' : view} onChange={event => chooseDetail(event.target.value)}>
          <option value="">Selecciona un análisis</option>
          {Object.entries(additionalViews).map(([key, label]) => <option value={key} key={key}>{label}</option>)}
        </select>
      </label>
      {view !== 'summary' && <div className="rounded-xl bg-[#07111f] p-3 text-slate-100"><MonitoringContent monitor={monitor} /></div>}
    </section>}
  </div>;
}
