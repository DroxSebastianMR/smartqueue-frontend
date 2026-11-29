import {
  Activity,
  BrainCircuit,
  ChartLine,
  Database,
  Gauge,
  ShieldAlert,
  UsersRound,
} from "lucide-react";
import { Link } from "react-router-dom";

import { PATHS } from "@/app/router/constants/paths";
import { Card } from "@/components/ui/card";
import { formatNumber } from "@/features/monitoring/constants/monitoring-format";
import type { MonitoringPageModel } from "@/features/monitoring/hooks/use-monitoring-page";

import { MonitoringDemoUsers } from "./monitoring-demo-users";

export function MonitoringSummary({
  monitor,
}: {
  monitor: MonitoringPageModel;
}) {
  const kpis = monitor.dashboard!.kpis;
  return (
    <>
      <MonitoringDemoUsers monitor={monitor} />
      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <Kpi
          icon={<UsersRound />}
          label="Compradores en cola"
          value={kpis ? formatNumber.format(kpis.waiting) : "—"}
          caption={
            kpis
              ? `${formatNumber.format(kpis.activeBuyers)} compras en proceso`
              : "Esperando la primera ventana"
          }
          tone="sky"
        />
        <Kpi
          icon={<Gauge />}
          label="Respuesta checkout p95"
          value={kpis ? `${formatNumber.format(kpis.latencyP95Ms)} ms` : "—"}
          caption="El 95% de compras respondió en este tiempo o menos"
          tone="violet"
        />
        <Kpi
          icon={<Activity />}
          label="Ingresos al checkout"
          value={kpis ? `${formatNumber.format(kpis.arrivalRate)} /s` : "—"}
          caption="Intentos de compra por segundo"
          tone="cyan"
        />
        <Kpi
          icon={<ShieldAlert />}
          label="Cupos de checkout"
          value={kpis ? String(kpis.currentLimit) : "—"}
          caption="Compradores simultáneos permitidos"
          tone="emerald"
        />
      </section>
      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <MonitorLink
          to={PATHS.MONITORING_ANALYTICS}
          icon={<Activity />}
          title="Operación de entradas"
          text="Flujo de compra y ventas confirmadas."
        />
        <MonitorLink
          to={PATHS.MONITORING_SATURATION}
          icon={<BrainCircuit />}
          title="Saturación y capacidad"
          text="Riesgo próximo y cupos aplicados."
        />
        <MonitorLink
          to={PATHS.MONITORING_DECISIONS}
          icon={<Database />}
          title="Decisiones registradas"
          text="Auditoría de cada ventana."
        />
        <MonitorLink
          to={PATHS.MONITORING_EXPERIMENTS}
          icon={<ChartLine />}
          title="Laboratorio ML"
          text="Resultados y estrategias."
        />
      </section>
      <Card className="border-sky-300/15 bg-sky-300/[.045] p-5">
        <p className="font-semibold text-sky-100">
          Por qué se muestran estos indicadores
        </p>
        <p className="mt-2 text-sm leading-6 text-slate-300">
          El resumen prioriza la salud de la compra de entradas: personas por
          atender, tiempo de checkout, ingresos de compra y cupos permitidos.
          Juntos permiten detectar presión antes de afectar una preventa o una
          función.
        </p>
      </Card>
    </>
  );
}

function Kpi({
  icon,
  label,
  value,
  caption,
  tone,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  caption: string;
  tone: "sky" | "violet" | "cyan" | "emerald";
}) {
  const toneClass = {
    sky: "bg-sky-400/10 text-sky-200",
    violet: "bg-violet-400/10 text-violet-200",
    cyan: "bg-cyan-400/10 text-cyan-200",
    emerald: "bg-emerald-400/10 text-emerald-200",
  }[tone];
  return (
    <Card className="border-slate-700/70 bg-[#0b1524]/90 p-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm text-slate-400">{label}</p>
          <p className="mt-2 text-3xl font-bold tracking-tight text-white">
            {value}
          </p>
        </div>
        <span
          className={`grid size-10 place-items-center rounded-xl ${toneClass} [&>svg]:size-5`}
        >
          {icon}
        </span>
      </div>
      <p className="mt-4 text-xs leading-5 text-slate-500">{caption}</p>
    </Card>
  );
}
function MonitorLink({
  to,
  icon,
  title,
  text,
}: {
  to: string;
  icon: React.ReactNode;
  title: string;
  text: string;
}) {
  return (
    <Link
      to={to}
      className="group rounded-2xl border border-slate-700/70 bg-[#0a121f]/90 p-5 transition hover:-translate-y-0.5 hover:border-sky-300/40 hover:bg-sky-300/[.045]"
    >
      <span className="grid size-10 place-items-center rounded-xl bg-sky-400/10 text-sky-200 transition group-hover:bg-sky-400/20 [&>svg]:size-5">
        {icon}
      </span>
      <p className="mt-4 font-semibold text-white">{title}</p>
      <p className="mt-1 text-sm leading-5 text-slate-400">{text}</p>
    </Link>
  );
}
