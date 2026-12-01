'use client';

import { useEffect, useState, type ReactNode } from 'react';
import clsx from 'clsx';
import { Activity, MousePointerClick } from 'lucide-react';
import { analytics } from '../../../lib/api';
import { errorMessages } from '../../../lib/api-errors';
import { delta, formatCount, formatDay, share } from '../../../lib/traffic';
import type { TrafficSummary } from '../../../lib/types';
import { DailyViewsChart } from './DailyViewsChart';
import { DeltaBadge } from './DeltaBadge';
import { PagesChart } from './PagesChart';

const PERIODS = [7, 30, 90] as const;

function Tile({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1 rounded-2xl border border-border bg-surface-1 p-5">
      <p className="text-sm text-text-muted">{label}</p>
      {children}
    </div>
  );
}

/** "Acessos ao site": period filter, headline numbers, visits per day and per page. */
export function TrafficPanel() {
  const [days, setDays] = useState<(typeof PERIODS)[number]>(30);
  const [data, setData] = useState<TrafficSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    analytics
      .summary(days)
      .then(
        (summary) => {
          if (!alive) return;
          setData(summary);
          setError('');
        },
        (err) => alive && setError(errorMessages(err)[0]),
      )
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [days]);

  const topPage = data?.pages[0];

  return (
    <section aria-labelledby="traffic-title" className="viz-root mt-8 flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="traffic-title" className="flex items-center gap-2 font-heading text-xl font-bold text-text">
            <Activity size={20} className="text-aki-green-400" /> Acessos ao site
          </h2>
          <p className="text-sm text-text-muted">
            {data ? `De ${formatDay(data.from)} a ${formatDay(data.to)}, comparado com os ${data.days} dias anteriores.` : 'Carregando…'}
          </p>
        </div>
        <div role="group" aria-label="Período" className="inline-flex rounded-xl border border-border bg-surface-1 p-1">
          {PERIODS.map((p) => (
            <button
              key={p}
              type="button"
              aria-pressed={days === p}
              onClick={() => {
                if (p === days) return;
                setLoading(true);
                setDays(p);
              }}
              className={clsx(
                'rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors',
                days === p ? 'bg-aki-green-500/15 text-aki-green-400' : 'text-text-muted hover:text-text',
              )}
            >
              {p} dias
            </button>
          ))}
        </div>
      </div>

      {error && (
        <p role="alert" className="rounded-xl border border-danger/50 bg-danger/10 px-4 py-3 text-sm text-danger">
          Não foi possível carregar os acessos: {error}
        </p>
      )}

      {data && (
        // While another period loads, keep the current numbers, dimmed (no layout jump).
        <div className={clsx('flex flex-col gap-4 transition-opacity', loading && 'opacity-50')}>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-[1.4fr_1fr_1fr_1.4fr]">
            <Tile label={`Acessos em ${data.days} dias`}>
              <p data-testid="traffic-total" className="font-heading text-5xl font-semibold leading-none text-text">
                {formatCount(data.total)}
              </p>
              <DeltaBadge delta={delta(data.total, data.previousTotal)} />
            </Tile>
            <Tile label="Média por dia">
              <p className="font-heading text-3xl font-semibold text-text">{formatCount(Math.round((data.total / data.days) * 10) / 10)}</p>
            </Tile>
            <Tile label="Cliques no WhatsApp">
              <p className="flex items-center gap-2 font-heading text-3xl font-semibold text-text">
                {formatCount(data.whatsapp)}
                <MousePointerClick size={18} className="text-text-muted" aria-hidden="true" />
              </p>
              <DeltaBadge delta={delta(data.whatsapp, data.previousWhatsapp)} />
            </Tile>
            <Tile label="Página mais acessada">
              <p className="truncate font-heading text-xl font-semibold text-text" title={topPage?.label}>
                {topPage?.label ?? '—'}
              </p>
              {topPage && (
                <p className="text-xs text-text-muted">
                  {formatCount(topPage.views)} acessos · {share(topPage.views, data.total)}% do total
                </p>
              )}
            </Tile>
          </div>

          {data.total === 0 ? (
            <div className="rounded-2xl border border-dashed border-border bg-surface-1 px-6 py-12 text-center">
              <p className="font-heading text-base font-semibold text-text">Nenhum acesso registrado neste período</p>
              <p className="mx-auto mt-1 max-w-md text-sm text-text-muted">
                {data.trackingSince
                  ? 'Escolha um período maior para ver os acessos anteriores.'
                  : 'A contagem começa agora: cada visita de cliente aparece aqui. Suas visitas logado no painel não contam.'}
              </p>
            </div>
          ) : (
            <>
              <div className="rounded-2xl border border-border bg-surface-1 p-5">
                <h3 className="mb-3 font-heading text-base font-semibold text-text">Acessos por dia</h3>
                <DailyViewsChart data={data.daily} />
              </div>
              <div className="rounded-2xl border border-border bg-surface-1 p-5">
                <PagesChart pages={data.pages} total={data.total} />
              </div>
              <p className="text-xs text-text-muted">
                Contagem desde {data.trackingSince ? formatDay(data.trackingSince) : '—'}. Não entram robôs nem as suas visitas logado no painel.
              </p>
            </>
          )}
        </div>
      )}
    </section>
  );
}
