import { useState } from "react";
import { ListOrdered, LoaderCircle, Play, UsersRound } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Select } from "@/components/ui/select";
import { useInjectDemoUsers } from "@/features/monitoring/hooks/use-monitoring-dashboard";
import type { MonitoringPageModel } from "@/features/monitoring/hooks/use-monitoring-page";

const userVolumes = [25, 100, 300, 800] as const;

export function MonitoringDemoUsers({
  monitor,
}: {
  monitor: MonitoringPageModel;
}) {
  const [count, setCount] = useState<(typeof userVolumes)[number]>(100);
  const mutation = useInjectDemoUsers(monitor.run?.id);
  const result = mutation.data;
  const immediateAdmission = Math.min(
    monitor.dashboard?.kpis?.currentLimit ?? 0,
    count,
  );
  const error = mutation.error instanceof Error ? mutation.error.message : null;

  return (
    <Card className="border-sky-300/20 bg-gradient-to-br from-sky-400/[.10] to-[#0a121f]/90 p-5">
      <div className="flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">
        <div className="max-w-2xl">
          <div className="flex items-center gap-3">
            <span className="grid size-10 place-items-center rounded-xl bg-sky-300/15 text-sky-100">
              <UsersRound className="size-5" />
            </span>
            <div>
              <h2 className="font-semibold text-white">
                Demostración de usuarios y cola FIFO
              </h2>
              <p className="text-sm text-slate-300">
                Crea participantes de laboratorio con turnos consecutivos; no
                crea cuentas reales.
              </p>
            </div>
          </div>
          <p className="mt-4 text-sm leading-6 text-slate-300">
            Los primeros cupos disponibles se admiten por turno. Los demás
            quedan en espera y el monitor se actualiza para mostrar la
            organización de la cola.
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-[180px_auto]">
          <Select
            value={count}
            onChange={(event) =>
              setCount(
                Number(event.target.value) as (typeof userVolumes)[number],
              )
            }
            aria-label="Cantidad de usuarios demostrativos"
          >
            {userVolumes.map((volume) => (
              <option key={volume} value={volume}>
                {volume} usuarios demo
              </option>
            ))}
          </Select>
          <Button
            onClick={() =>
              mutation.mutate({ count, admitImmediately: immediateAdmission })
            }
            disabled={!monitor.run || mutation.isPending}
          >
            {mutation.isPending ? (
              <LoaderCircle className="size-4 animate-spin" />
            ) : (
              <Play className="size-4" />
            )}
            Generar usuarios
          </Button>
        </div>
      </div>
      {!monitor.run ? (
        <p className="mt-4 text-sm text-amber-200">
          Selecciona una corrida activa para habilitar la demostración.
        </p>
      ) : null}
      {error ? (
        <p className="mt-4 rounded-lg border border-rose-300/20 bg-rose-300/10 px-3 py-2 text-sm text-rose-100">
          No se pudieron generar usuarios: {error}
        </p>
      ) : null}
      {result ? (
        <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Metric
            label="Usuarios agregados"
            value={String(result.created)}
            detail={`Hasta turno ${result.lastTurn}`}
          />
          <Metric
            label="En cola"
            value={`${result.waitingPercentage}%`}
            detail={`${result.waiting} esperando`}
          />
          <Metric
            label="Admitidos"
            value={`${result.admittedPercentage}%`}
            detail={`${result.admitted} activos · ${result.admittedNow} ahora`}
          />
          <Metric
            label="Orden FIFO"
            value={`${result.fifoIntegrityPercentage}%`}
            detail="Turnos verificados sin saltos"
            icon={<ListOrdered className="size-4" />}
          />
        </div>
      ) : null}
    </Card>
  );
}

function Metric({
  label,
  value,
  detail,
  icon,
}: {
  label: string;
  value: string;
  detail: string;
  icon?: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border border-white/10 bg-slate-950/25 p-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-medium uppercase tracking-[.12em] text-slate-400">
          {label}
        </p>
        {icon ? <span className="text-sky-200">{icon}</span> : null}
      </div>
      <p className="mt-2 text-2xl font-bold text-white">{value}</p>
      <p className="mt-1 text-xs text-slate-400">{detail}</p>
    </div>
  );
}
