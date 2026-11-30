import { useId } from 'react';
import { adminStyles } from '@/features/admin/constants/admin-styles';

export const telemetryTime = new Intl.DateTimeFormat('es-PE', { hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone: 'America/Lima' });

export function monitorPercent(value: number | null | undefined) {
  return value == null ? '—' : `${new Intl.NumberFormat('es-PE', { maximumFractionDigits: 1 }).format(value)} %`;
}

type ChartSeries = { label: string; color: string; values: (number | null)[]; dashed?: boolean };

export function LivePercentageChart({ title, description, times, series }: {
  title: string; description: string; times: string[]; series: ChartSeries[];
}) {
  const heading = useId();
  const width = 940;
  const height = 258;
  const padding = { top: 20, left: 54, right: 20, bottom: 35 };
  const plotHeight = height - padding.top - padding.bottom;
  const plotWidth = width - padding.left - padding.right;
  const dates = times.map(time => new Date(time));
  const first = dates[0]?.getTime() ?? 0;
  const span = (dates.at(-1)?.getTime() ?? first) - first;
  const x = (index: number) => span ? padding.left + (dates[index].getTime() - first) / span * plotWidth : padding.left + plotWidth / 2;
  const y = (percent: number) => padding.top + (100 - Math.max(0, Math.min(100, percent))) / 100 * plotHeight;
  const indexes = Array.from(new Set([0, Math.floor((times.length - 1) / 2), times.length - 1]));
  const hasData = series.some(item => item.values.some(value => value !== null));
  return <section aria-labelledby={heading} className={`${adminStyles.panel} p-4 sm:p-6`}>
    <h2 id={heading} className="font-semibold text-slate-900">{title}</h2>
    <p className="mt-1 text-sm text-slate-600">{description}</p>
    <div className="my-4 flex flex-wrap gap-x-5 gap-y-2 text-xs text-slate-700">
      {series.map(item => <span key={item.label} className="inline-flex items-center gap-2">
        <span aria-hidden="true" className="w-5 border-t-[3px]" style={{ borderColor: item.color, borderStyle: item.dashed ? 'dashed' : 'solid' }} />{item.label}
        <strong>{monitorPercent(item.values.at(-1))}</strong>
      </span>)}
    </div>
    {hasData ? <svg role="img" aria-labelledby={heading} className="w-full overflow-visible rounded-lg bg-slate-50" viewBox={`0 0 ${width} ${height}`}>
      {[0, 25, 50, 75, 100].map(tick => <g key={tick}>
        <line x1={padding.left} y1={y(tick)} x2={width - padding.right} y2={y(tick)} stroke="#dbe3ee" strokeDasharray="4 5" />
        <text x={padding.left - 8} y={y(tick) + 4} textAnchor="end" fill="#475569" fontSize="12">{tick} %</text>
      </g>)}
      {indexes.map(index => <text key={index} x={x(index)} y={height - 12} textAnchor={times.length === 1 ? 'middle' : index === 0 ? 'start' : index === times.length - 1 ? 'end' : 'middle'}
        fill="#475569" fontSize="12">{telemetryTime.format(dates[index])}</text>)}
      {series.map(item => {
        const path = item.values.flatMap((value, index) => value === null ? [] :
          [`${index === 0 || item.values[index - 1] === null ? 'M' : 'L'} ${x(index)} ${y(value)}`]).join(' ');
        return <g key={item.label} stroke={item.color}>
          <path d={path} fill="none" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={item.dashed ? '7 5' : undefined} />
          {item.values.map((value, index) => value !== null && <circle key={times[index]} cx={x(index)} cy={y(value)} r={times.length <= 12 ? 4 : 2} fill={item.color}>
            <title>{telemetryTime.format(dates[index])} · {item.label} · {monitorPercent(value)}</title>
          </circle>)}
        </g>;
      })}
    </svg> : <p className="grid min-h-36 place-items-center rounded-lg border border-dashed border-slate-200 text-sm text-slate-600">Esperando mediciones.</p>}
  </section>;
}
