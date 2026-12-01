/** Pure helpers for the dashboard charts. */
import type { TrafficPage } from './types';

/** Clean axis ticks from 0 up to at least `max`, in 4 even steps (1, 2, 2.5 or 5 × 10ⁿ). */
export function yTicks(max: number): number[] {
  const target = Math.max(max, 4);
  const rough = target / 4;
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * magnitude).find((s) => s * 4 >= target && Number.isInteger(s)) ?? 10 * magnitude;
  return [0, 1, 2, 3, 4].map((i) => i * step);
}

export interface Delta {
  direction: 'up' | 'down' | 'flat';
  /** whole percent; null when there is nothing to compare with */
  percent: number | null;
}

export function delta(current: number, previous: number): Delta {
  const direction = current > previous ? 'up' : current < previous ? 'down' : 'flat';
  return { direction, percent: previous === 0 ? null : Math.round(((current - previous) / previous) * 100) };
}

export const formatCount = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 1 });

export const share = (part: number, total: number) => (total ? Math.round((part / total) * 100) : 0);

/** "2026-12-01" → "01/12" */
export const formatDay = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;

/** "2026-12-01" → "ter., 1 de dez." */
export function formatDayLong(iso: string): string {
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString('pt-BR', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
}

/** The top `limit` pages, with the rest folded into one "outras" row. */
export function foldPages(pages: TrafficPage[], limit: number): TrafficPage[] {
  if (pages.length <= limit + 1) return pages;
  const rest = pages.slice(limit);
  return [
    ...pages.slice(0, limit),
    {
      path: '__outras__',
      label: `Outras ${rest.length} páginas`,
      views: rest.reduce((a, p) => a + p.views, 0),
      previous: rest.reduce((a, p) => a + p.previous, 0),
    },
  ];
}
