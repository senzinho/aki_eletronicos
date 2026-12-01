'use client';

import { useState } from 'react';
import clsx from 'clsx';
import { BarChart3, Table2 } from 'lucide-react';
import { delta, foldPages, formatCount, share } from '../../../lib/traffic';
import type { TrafficPage } from '../../../lib/types';
import { DeltaBadge } from './DeltaBadge';

const TOP = 8;

/** Visits per page as ranked horizontal bars (one hue: the length is the data), with a table twin. */
export function PagesChart({ pages, total }: { pages: TrafficPage[]; total: number }) {
  const [table, setTable] = useState(false);
  const [active, setActive] = useState<string | null>(null);
  const rows = foldPages(pages, TOP);
  const max = Math.max(1, ...rows.map((p) => p.views));

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <h3 className="font-heading text-base font-semibold text-text">Acessos por página</h3>
        <button
          type="button"
          onClick={() => setTable((t) => !t)}
          aria-pressed={table}
          className="inline-flex items-center gap-1.5 rounded-lg border border-border px-2.5 py-1.5 text-xs font-semibold text-text-muted hover:text-text"
        >
          {table ? <BarChart3 size={14} /> : <Table2 size={14} />}
          {table ? 'Ver gráfico' : 'Ver tabela'}
        </button>
      </div>

      {table ? (
        <div className="max-h-96 overflow-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-xs text-text-muted">
              <tr className="border-b border-border">
                <th className="py-2 font-medium">Página</th>
                <th className="py-2 text-right font-medium">Acessos</th>
                <th className="py-2 text-right font-medium">% do total</th>
                <th className="py-2 text-right font-medium">Período anterior</th>
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {pages.map((p) => (
                <tr key={p.path} className="border-b border-border last:border-0">
                  <td className="py-2 pr-3">
                    <span className="text-text">{p.label}</span>
                    <span className="block text-xs text-text-muted">{p.path}</span>
                  </td>
                  <td className="py-2 text-right text-text">{formatCount(p.views)}</td>
                  <td className="py-2 text-right text-text-muted">{share(p.views, total)}%</td>
                  <td className="py-2 text-right text-text-muted">{formatCount(p.previous)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <ul className="flex flex-col" onPointerLeave={() => setActive(null)}>
          {rows.map((p) => (
            <li
              key={p.path}
              data-testid="page-bar"
              tabIndex={0}
              onPointerEnter={() => setActive(p.path)}
              onFocus={() => setActive(p.path)}
              onBlur={() => setActive(null)}
              aria-label={`${p.label}: ${p.views} acessos, ${share(p.views, total)}% do total`}
              className={clsx(
                'relative grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 rounded-lg px-2 py-2 outline-none sm:grid-cols-[minmax(0,14rem)_minmax(0,1fr)_auto]',
                active === p.path && 'bg-surface-2',
              )}
            >
              <span className="truncate text-sm text-text" title={p.label}>
                {p.label}
              </span>
              <span aria-hidden="true" className="order-last col-span-2 block h-3.5 sm:order-none sm:col-span-1">
                <span
                  className={clsx('block h-full rounded-r-[4px] transition-[width,filter] duration-500', active === p.path && 'brightness-125')}
                  style={{
                    width: `max(2px, ${(p.views / max) * 100}%)`,
                    backgroundColor: p.path === '__outras__' ? 'var(--text-muted)' : 'var(--viz-series)',
                  }}
                />
              </span>
              <span className="min-w-20 text-right text-sm tabular-nums">
                <span className="font-semibold text-text">{formatCount(p.views)}</span>
                <span className="ml-1.5 text-xs text-text-muted">{share(p.views, total)}%</span>
              </span>
              {active === p.path && (
                <span
                  role="status"
                  data-testid="page-tooltip"
                  className="pointer-events-none absolute -top-9 right-2 z-10 flex items-center gap-2 whitespace-nowrap rounded-xl border border-border bg-surface-2 px-3 py-1.5 text-xs shadow-xl"
                >
                  <span className="font-semibold text-text">{formatCount(p.views)} acessos</span>
                  <span className="text-text-muted">antes: {formatCount(p.previous)}</span>
                  <DeltaBadge delta={delta(p.views, p.previous)} />
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
