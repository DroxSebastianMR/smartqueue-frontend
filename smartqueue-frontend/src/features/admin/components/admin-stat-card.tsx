import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

const tones = {
  blue: 'bg-blue-50 text-blue-700',
  green: 'bg-emerald-50 text-emerald-700',
  amber: 'bg-amber-50 text-amber-800',
  slate: 'bg-slate-100 text-slate-600',
};

type AdminStatCardProps = {
  label: string;
  value: ReactNode;
  detail?: ReactNode;
  icon: ReactNode;
  tone?: keyof typeof tones;
  selected?: boolean;
  onSelect?: () => void;
};

export function AdminStatCard({ label, value, detail, icon, tone = 'blue', selected, onSelect }: AdminStatCardProps) {
  const classes = cn(
    'min-w-0 rounded-xl border bg-white p-4 text-left shadow-sm',
    selected ? 'border-blue-300 ring-1 ring-blue-100' : 'border-slate-200',
    onSelect && 'w-full cursor-pointer motion-safe:transition hover:border-blue-300 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600',
  );
  const content = <>
    <span className="flex items-start justify-between gap-3">
      <span className="pt-1 text-sm font-medium text-slate-600">{label}</span>
      <span aria-hidden="true" className={cn('grid size-9 shrink-0 place-items-center rounded-lg [&>svg]:size-[18px]', tones[tone])}>{icon}</span>
    </span>
    <span className="mt-1 block text-3xl font-semibold tabular-nums tracking-tight text-slate-900">{value}</span>
    {detail && <span className="mt-1 block text-xs leading-5 text-slate-600">{detail}</span>}
  </>;
  return onSelect
    ? <button type="button" aria-pressed={selected ?? false} className={classes} onClick={onSelect}>{content}</button>
    : <div className={classes}>{content}</div>;
}
