import type { ReactNode } from 'react';
import { adminStyles } from '../constants/admin-styles';

export function AdminCommercialTable({ title, description, columns, children, footer }: {
  title: string;
  description: string;
  columns: string[];
  children: ReactNode;
  footer?: ReactNode;
}) {
  return <section className={adminStyles.panel}>
    <header className="border-b border-slate-200 px-5 py-4">
      <h2 className="font-semibold text-slate-900">{title}</h2>
      <p className="mt-1 text-xs leading-5 text-slate-600">{description}</p>
    </header>
    <div className="overflow-x-auto">
      <table aria-label={title} className="w-full whitespace-nowrap text-left text-sm text-slate-700 [&_td]:px-4 [&_td]:py-3 [&_th]:px-4 [&_th]:py-3">
        <thead className="bg-slate-50 text-xs font-semibold text-slate-600">
          <tr>{columns.map(column => <th key={column} scope="col">{column}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-slate-100 tabular-nums">{children}</tbody>
      </table>
    </div>
    {footer}
  </section>;
}

export function AdminCommercialEmpty({ children }: { children: ReactNode }) {
  return <div className={`${adminStyles.panel} px-5 py-9 text-center text-sm text-slate-600`}>{children}</div>;
}
