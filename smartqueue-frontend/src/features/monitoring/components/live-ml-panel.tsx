import { useState, type FormEvent } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Activity, DoorOpen, Gauge, Play, ScanLine, UsersRound } from 'lucide-react';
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
  const [profile, setProfile] = useState<'NORMAL' | 'PRESSURE'>('PRESSURE');
  const run = monitor.run;
  const progress = monitor.dashboard?.liveProgress;
  const sale = monitor.dashboard?.saleAdmission;
  const running = monitor.runs.some(item => item.generatorVersion === 'admin-live-demo-v2' && item.status === 'RUNNING');
  const simulated = run?.generatorVersion.startsWith('admin-live-demo-');
  const history = monitor.history;
  const prediction = monitor.prediction;
  const kpis = monitor.dashboard?.kpis;
  const risks = history.flatMap(point => point.prediction?.riskScore != null && !point.prediction.fallbackUsed ? [point.prediction.riskScore * 100] : []);
  const peakRisk = risks.length ? Math.max(...risks) : null;
  const measuredErrors = history.filter(point => point.criticalRequestCount > 0);
  const lastError = measuredErrors.at(-1);
  const peakError = measuredErrors.length ? Math.max(...measuredErrors.map(point => point.errorRate)) * 100 : null;
  const lastCut = history.findLast(point => point.prediction && point.prediction.appliedLimit < point.prediction.previousLimit);
  const cut = lastCut?.prediction;
  const finished = progress?.total ? progress.completed / progress.total * 100 : 0;
  const nextAdmission = progress?.nextInLine;
  const availabilityDetail = progress?.recovering ? 'Reanudando la corrida'
    : progress?.availableNow == null ? 'Corrida sin admisión activa'
    : progress.availableNow === 0 ? 'Todos los cupos están ocupados'
    : nextAdmission ? `${nextAdmission} pueden pasar por orden de llegada` : 'Capacidad libre para nuevas admisiones';
  const start = useMutation({
    mutationFn: monitoringService.startLive,
    onSuccess: async result => {
      setSearch({ tab: 'ml', runId: result.id });
      await client.invalidateQueries({ queryKey: ['monitoring'] });
    },
  });

  function launch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    start.mutate({ count: Number(count), profile });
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
    <section className={`${adminStyles.panel} grid gap-4 p-4 sm:grid-cols-2 sm:p-6`}>
      <div>
        <h2 className="font-semibold text-slate-900">Compra pública · alta demanda</h2>
        <p className="mt-1 text-sm leading-6 text-slate-600">Activa SmartQueue en Cartelera para proteger la venta de esa película. Sus funciones conservan filas separadas y el público espera solo cuando se ocupan los cupos.</p>
      </div>
      <div>
        <h2 className="font-semibold text-slate-900">SmartQueue ML · laboratorio</h2>
        <p className="mt-1 text-sm leading-6 text-slate-600">La prueba pone a los participantes en fila desde el inicio. Pueden pasar por orden de llegada mientras queden cupos; la predicción ajusta el límite durante la corrida.</p>
      </div>
    </section>
    <section className={`${adminStyles.panel} grid gap-4 p-4 sm:p-6 lg:grid-cols-[1fr_auto] lg:items-end`}>
      <div>
        <h2 className="font-semibold text-slate-900">Prueba predictiva de SmartQueue ML</h2>
        <p className="mt-1 max-w-prose text-sm text-slate-600">Los participantes entran juntos y avanzan por turnos. El escenario de presión añade demoras y fallos simulados al checkout para mostrar cómo responde el límite.</p>
        {(running || start.isPending) && <p role="status" className="mt-2 font-medium text-blue-700">
          {progress?.recovering ? 'Recuperando la corrida desde el último avance guardado.' : 'Simulación en curso. Las ventanas se grafican a medida que se completan.'}
        </p>}
        {start.isError && <p role="alert" className="mt-2 text-sm text-rose-800">{start.error.message}</p>}
      </div>
      <form onSubmit={launch} className="flex flex-wrap items-end gap-3">
        <label className="w-36 text-sm font-medium text-slate-800">Usuarios simulados
          <input className={adminStyles.field} type="number" min={5} max={1000} step={1} required value={count}
            onChange={event => setCount(event.target.value)} />
        </label>
        <label className="min-w-44 text-sm font-medium text-slate-800">Escenario
          <select className={adminStyles.field} value={profile} onChange={event => setProfile(event.target.value === 'NORMAL' ? 'NORMAL' : 'PRESSURE')}>
            <option value="PRESSURE">Pico con fallos</option>
            <option value="NORMAL">Operación normal</option>
          </select>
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
            {item.generatorVersion.startsWith('admin-live-demo-') ? 'Laboratorio web' : item.generatorVersion === 'public-showtime-v1' ? 'Venta pública' : 'Experimento'} · {item.controlMode} · {new Date(item.startedAt).toLocaleString('es-PE', { timeZone: 'America/Lima' })}
          </option>)}
        </select>
      </label>
      {run && <p className="rounded-lg bg-blue-50 px-3 py-2 text-sm font-semibold text-blue-800" role="status">
        {monitor.status?.label}{simulated ? ` · ${history.length} ventanas medidas` : ''}
      </p>}
    </section>
    {monitor.isError && <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
      <p>{progress ? 'No llegan datos nuevos. Se muestra el último avance recibido.' : 'No se pudo consultar la corrida.'} El panel seguirá intentando conectar.</p>
      <button type="button" onClick={() => void monitor.refresh()} className="font-semibold underline">Reintentar ahora</button>
    </div>}
    {!monitor.isError && (monitor.isLoading || !kpis) && <p role="status" className={`${adminStyles.panel} p-4 text-sm text-slate-600`}>
      {monitor.isLoading ? 'Cargando telemetría…' : monitor.message ?? 'Esperando la primera ventana de la corrida.'}
    </p>}
    {sale && <section className={`${adminStyles.panel} space-y-3 p-4 sm:p-6`}>
      <h2 className="font-semibold text-slate-900">Cola de la venta pública</h2>
      <div className="grid gap-3 sm:grid-cols-3">
        <AdminStatCard label="Cupos libres ahora" value={monitor.isError ? '—' : sale.availableNow ?? '—'} icon={<DoorOpen />} />
        <AdminStatCard label="En espera" value={sale.waiting} icon={<UsersRound />} />
        <AdminStatCard label="Checkout en curso" value={`${sale.active} / ${sale.limit}`} icon={<Activity />} />
      </div>
    </section>}
    {progress && <section className={`${adminStyles.panel} space-y-4 p-4 sm:p-6`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div><h2 className="font-semibold text-slate-900">Cola en vivo</h2>
          <p className="mt-1 text-sm text-slate-600">{progress.injected} inyectados de {progress.total}
            {monitor.updatedAt > 0 && ` · Última lectura ${telemetryTime.format(new Date(monitor.updatedAt))}`}</p></div>
        <strong className="text-xl tabular-nums text-blue-700">{monitorPercent(finished)} completado</strong>
      </div>
      <progress aria-label="Compras simuladas completadas" max={progress.total || 1} value={progress.completed} className="h-3 w-full accent-blue-600" />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <AdminStatCard label="Cupos libres ahora" value={monitor.isError ? '—' : progress.availableNow ?? '—'}
          detail={monitor.isError ? 'Esperando una lectura actual' : availabilityDetail} icon={<DoorOpen />} tone={progress.availableNow ? 'green' : 'slate'} />
        <AdminStatCard label="En espera" value={progress.waiting} detail={progress.ended ? `${progress.ended} finalizaron sin compra` : 'Pendientes de admitir por FIFO'} icon={<UsersRound />} />
        <AdminStatCard label="Checkout en curso" value={`${progress.active} / ${progress.limit}`} detail={run?.status === 'RUNNING' ? 'Participantes activos / límite simultáneo' : 'Actividad al finalizar / último límite'} icon={<Activity />} />
        <AdminStatCard label="Compras completadas" value={progress.completed} detail="Participantes que ya salieron del checkout" icon={<ScanLine />} tone="green" />
      </div>
      {progress.pressureThresholds && <p className="text-sm leading-6 text-slate-600">
        El controlador puede bajar el límite con riesgo predicho de {monitorPercent(progress.highThreshold * 100)},
        errores técnicos de {monitorPercent(progress.pressureThresholds.errorRate * 100)} o latencia p95 de {progress.pressureThresholds.latencyP95Ms / 1_000} s.
      </p>}
    </section>}
    {(kpis || progress) && <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <AdminStatCard label="Riesgo de saturación" value={monitorPercent(prediction?.riskScore == null ? null : prediction.riskScore * 100)}
        detail={prediction?.fallbackUsed ? `Sin predicción en esta ventana · pico ${monitorPercent(peakRisk)}` : progress ? `Pico ${monitorPercent(peakRisk)} · umbral ML ${monitorPercent(progress.highThreshold * 100)}` : 'Horizonte predictivo de 30 s'} icon={<Gauge />} tone="amber" />
      <AdminStatCard label="Errores técnicos del checkout" value={monitorPercent(lastError && lastError.errorRate * 100)}
        detail={lastError ? `${lastError.technicalErrorCount} de ${lastError.criticalRequestCount} solicitudes · pico ${monitorPercent(peakError)}` : 'Esperando solicitudes medidas'} icon={<ScanLine />} tone="amber" />
      <AdminStatCard label="Ocupación de cupos" value={monitorPercent(progress && progress.limit > 0 ? progress.active / progress.limit * 100 : kpis && kpis.currentLimit > 0 ? kpis.activeBuyers / kpis.currentLimit * 100 : null)}
        detail={progress ? `Límite inicial ${progress.initialLimit} · rango ${progress.minLimit}–${progress.maxLimit}` : `${kpis?.currentLimit ?? 0} cupos`} icon={<Activity />} />
      <AdminStatCard label="Último recorte de admisión" value={monitorPercent(cut ? (cut.previousLimit - cut.appliedLimit) / cut.previousLimit * 100 : history.length ? 0 : null)}
        detail={cut ? `De ${cut.previousLimit} a ${cut.appliedLimit} cupos · p95 ${lastCut.latencyP95Ms.toFixed(0)} ms` : 'Esperando una decisión de reducción'} icon={<UsersRound />} tone="slate" />
    </div>}
    <LivePercentageChart title="Predicción y saturación por ventana"
      description="El riesgo del modelo, la ocupación y los errores observados se actualizan al cerrar cada ventana de 10 segundos."
      times={history.map(point => point.windowEnd)}
      series={[
        { label: 'Riesgo predicho', color: '#7c3aed', values: history.map(point => point.prediction?.riskScore == null || point.prediction.fallbackUsed ? null : point.prediction.riskScore * 100) },
        { label: 'Cupos ocupados al cierre', color: '#0f766e', dashed: true, values: history.map(point => point.admissionLimit > 0 ? point.activeBuyers / point.admissionLimit * 100 : null) },
        { label: 'Errores del checkout', color: '#b45309', dashed: true, values: history.map(point => point.criticalRequestCount > 0 ? point.errorRate * 100 : null) },
      ]} />
    {history.length > 0 && <section className={`${adminStyles.panel} p-4 sm:p-6`}>
      <h2 className="font-semibold text-slate-900">Ventanas recientes</h2>
      <ul className="mt-3 divide-y divide-slate-100 text-sm text-slate-700">
        {history.slice(-5).reverse().map(point => <li key={point.id} className="flex flex-wrap justify-between gap-2 py-2">
          <span>{telemetryTime.format(new Date(point.windowEnd))} · {point.queueLength} en espera · cupo {point.prediction ? `${point.prediction.previousLimit} → ${point.prediction.appliedLimit}` : point.admissionLimit}</span>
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
