export const adminStyles = {
  page: 'mx-auto max-w-[1920px] space-y-5 px-4 py-5 md:px-5 lg:px-7 lg:py-6',
  panel: 'overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm',
  actionButton: 'inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-blue-700',
  secondaryButton: 'h-10 shrink-0 rounded-lg border-slate-300 bg-white px-3 text-slate-700 hover:bg-slate-100 hover:text-slate-900',
  technicalLabel: 'font-mono text-[10px] font-bold uppercase tracking-[.13em] text-slate-500',
  field: 'mt-1.5 h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-600 focus:border-sky-400 focus:ring-2 focus:ring-sky-400/15',
} as const;
