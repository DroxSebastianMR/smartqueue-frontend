import { useEffect, useState, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ShieldCheck, UsersRound } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '@/app/providers/auth/use-auth';
import { Button } from '@/components/ui/button';
import { apiClient, apiPost } from '@/infrastructure/api/client/axios.instance';

type Admission = { state: 'DIRECT' } | { state: 'CLOSED'; opensAt: string | null }
  | { state: 'WAITING'; turn: number; ahead: number } | { state: 'ADMITTED'; turn: number; expiresAt: string };

export function ShowtimeQueueGate({ showtimeId, children }: { showtimeId: string; children: ReactNode }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [leaving, setLeaving] = useState(false);
  const [leaveError, setLeaveError] = useState(false);
  const [expiredPass, setExpiredPass] = useState<string>();
  const path = `/showtimes/${encodeURIComponent(showtimeId)}/admission`;
  const query = useQuery({
    queryKey: ['showtime-admission', showtimeId, user?.id],
    queryFn: () => apiPost<Admission>(path),
    enabled: !leaving,
    refetchOnMount: 'always',
    refetchOnWindowFocus: false,
    refetchIntervalInBackground: true,
    refetchInterval: snapshot => {
      const state = snapshot.state.data?.state;
      if (state === 'ADMITTED') return false;
      return state === 'WAITING' ? 2_000 : 12_000;
    },
  });
  const admission = query.data;
  const expiry = admission?.state === 'ADMITTED' ? admission.expiresAt : undefined;
  useEffect(() => {
    if (!expiry) return;
    const timer = window.setTimeout(() => setExpiredPass(expiry), Math.max(0, Date.parse(expiry) - Date.now()));
    return () => window.clearTimeout(timer);
  }, [expiry]);

  async function leave() {
    setLeaving(true);
    setLeaveError(false);
    try {
      await apiClient.delete(path);
      navigate('/#cinema-finder');
    } catch {
      setLeaveError(true);
      setLeaving(false);
    }
  }

  if (admission?.state === 'DIRECT') return children;
  if (admission?.state === 'ADMITTED' && expiredPass !== expiry) {
    return <>
      <div className="mx-auto my-4 flex max-w-[1600px] flex-wrap items-center justify-between gap-3 rounded-lg border border-emerald-300/20 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-100">
        <p className="flex items-center gap-2"><ShieldCheck size={17} aria-hidden="true" /> Puedes elegir tus butacas hasta las {new Date(admission.expiresAt).toLocaleTimeString('es-PE')}</p>
        <Button variant="outline" disabled={leaving} onClick={() => void leave()}>Volver a horarios</Button>
        {leaveError && <p role="alert">No se pudo salir. Vuelve a intentar.</p>}
      </div>
      {children}
    </>;
  }

  return <section className="mx-auto my-14 max-w-xl space-y-4 rounded-2xl border border-white/10 bg-[#111720] p-6 text-white sm:p-8">
    <UsersRound size={26} className="text-sky-200" />
    <h1 className="text-2xl font-semibold">{admission?.state === 'WAITING' ? 'Estás en la fila virtual' :
      admission?.state === 'CLOSED' ? 'La venta está cerrada' : expiredPass ? 'Tu turno venció' : 'Preparando el acceso'}</h1>
    {admission?.state === 'WAITING' && <div role="status" className="space-y-2">
      <p>Turno {admission.turn} · {admission.ahead} {admission.ahead === 1 ? 'persona delante' : 'personas delante'}</p>
      <p className="text-sm text-slate-400">Cuando se libere un cupo, el mapa de butacas se abrirá automáticamente.</p>
    </div>}
    {admission?.state === 'CLOSED' && admission.opensAt && Date.parse(admission.opensAt) > Date.now() &&
      <p>La venta abre el {new Date(admission.opensAt).toLocaleString('es-PE')}.</p>}
    {query.isError && <p role="alert" className="text-sm text-amber-200">Se interrumpió la consulta de la fila. Puedes volver a intentar.</p>}
    {leaveError && <p role="alert">No se pudo abandonar la fila. Vuelve a intentar.</p>}
    <div className="flex flex-wrap items-center gap-3">
      {(expiredPass || query.isError) && <Button disabled={query.isFetching} onClick={() => void query.refetch()}>{expiredPass ? 'Volver a la fila' : 'Reintentar'}</Button>}
      {admission?.state === 'WAITING' ? <Button variant="outline" disabled={leaving} onClick={() => void leave()}>Abandonar la fila</Button>
        : <Link className="text-sm underline" to="/#cinema-finder">Elegir otra función</Link>}
    </div>
  </section>;
}
