import { Activity, BrainCircuit } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { AdminPageHeader } from '@/features/admin/components';
import { adminStyles } from '@/features/admin/constants/admin-styles';
import { SystemPerformancePanel } from '../components/system-performance-panel';
import { LiveMlPanel } from '../components/live-ml-panel';

export function SystemMonitorPage() {
  const [params, setParams] = useSearchParams();
  const ml = params.get('tab') === 'ml';
  return <div className={adminStyles.page}>
    <AdminPageHeader eyebrow="Tecnología e infraestructura" title="Monitoreo del sistema"
      description="Consulta el rendimiento de los servicios y observa cómo SmartQueue ML responde a la demanda." />
    <div className={`${adminStyles.panel} flex p-2`}>
      <div className="flex flex-wrap gap-1 rounded-lg bg-slate-100 p-1" role="group" aria-label="Vistas de monitoreo">
        {[
          { selected: !ml, label: 'Rendimiento y servicios', icon: Activity, value: '' },
          { selected: ml, label: 'SmartQueue ML', icon: BrainCircuit, value: 'ml' },
        ].map(({ selected, label, icon: Icon, value }) => <button key={label} type="button" aria-pressed={selected} onClick={() => {
          if (selected) return;
          const next = new URLSearchParams(params);
          if (value) next.set('tab', value);
          else next.delete('tab');
          setParams(next);
        }}
          className={`flex items-center gap-2 rounded-md px-3 py-2 text-sm font-semibold ${selected ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}>
          <Icon size={16} aria-hidden="true" />{label}</button>)}
      </div>
    </div>
    {ml ? <LiveMlPanel /> : <SystemPerformancePanel />}
  </div>;
}
