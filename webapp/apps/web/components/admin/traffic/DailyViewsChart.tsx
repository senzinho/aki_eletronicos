'use client';

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { formatCount, formatDay, formatDayLong, yTicks } from '../../../lib/traffic';

const HEIGHT = 240;
// the right margin holds the "hoje" label next to the last point
const PAD = { top: 22, right: 58, bottom: 28, left: 40 };

/** Daily visits as a single-series area chart with a snapping crosshair (pointer and arrow keys). */
export function DailyViewsChart({ data }: { data: { date: string; views: number }[] }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [active, setActive] = useState<number | null>(null);

  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const max = Math.max(0, ...data.map((d) => d.views));
  const ticks = yTicks(max);
  const top = ticks[ticks.length - 1];
  const innerW = Math.max(0, width - PAD.left - PAD.right);
  const innerH = HEIGHT - PAD.top - PAD.bottom;
  const last = data.length - 1;
  const x = (i: number) => PAD.left + (last === 0 ? innerW / 2 : (i * innerW) / last);
  const y = (v: number) => PAD.top + innerH - (v / top) * innerH;
  const line = data.map((d, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(d.views).toFixed(1)}`).join('');
  const area = `${line}L${x(last)},${y(0)}L${x(0)},${y(0)}Z`;
  // As many date labels as fit, counted back from today so the last day is always labelled.
  const every = Math.max(1, Math.ceil(data.length / Math.max(2, Math.floor(innerW / 70))));
  const peak = max > 0 ? data.findIndex((d) => d.views === max) : -1;

  function pointAt(e: PointerEvent<SVGSVGElement>) {
    const px = e.clientX - e.currentTarget.getBoundingClientRect().left;
    const i = last === 0 ? 0 : Math.round(((px - PAD.left) / innerW) * last);
    setActive(Math.min(last, Math.max(0, i)));
  }

  function onKey(e: KeyboardEvent) {
    const from = active ?? last;
    const next = { ArrowLeft: from - 1, ArrowRight: from + 1, Home: 0, End: last }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    setActive(Math.min(last, Math.max(0, next)));
  }

  const point = active === null ? null : data[active];

  return (
    <div
      ref={boxRef}
      tabIndex={0}
      role="group"
      aria-label={`Acessos por dia. Use as setas para percorrer os ${data.length} dias.`}
      onKeyDown={onKey}
      onBlur={() => setActive(null)}
      className="relative rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-aki-green-500"
      style={{ height: HEIGHT }}
    >
      {width > 0 && (
        <svg width={width} height={HEIGHT} onPointerMove={pointAt} onPointerLeave={() => setActive(null)} className="block touch-pan-y">
          {ticks.map((t) => (
            <g key={t}>
              <line x1={PAD.left} x2={width - PAD.right} y1={y(t)} y2={y(t)} stroke="var(--viz-grid)" strokeWidth="1" />
              <text x={PAD.left - 8} y={y(t) + 4} textAnchor="end" className="fill-text-muted text-[11px] tabular-nums">
                {formatCount(t)}
              </text>
            </g>
          ))}
          {data.map((d, i) =>
            (last - i) % every === 0 ? (
              <text key={d.date} x={x(i)} y={HEIGHT - 8} textAnchor="middle" className="fill-text-muted text-[11px] tabular-nums">
                {formatDay(d.date)}
              </text>
            ) : null,
          )}

          <path d={area} fill="var(--viz-series)" opacity="0.1" />
          <path d={line} fill="none" stroke="var(--viz-series)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />

          {peak >= 0 && peak !== last && active === null && (
            <text x={x(peak)} y={y(max) - 8} textAnchor={peak === 0 ? 'start' : 'middle'} className="fill-text text-[11px] font-semibold">
              pico: {formatCount(max)}
            </text>
          )}
          {/* Today is still running, so label it: the line ending low isn't a drop. */}
          {data.length > 0 && active === null && (
            <text x={x(last) + 9} y={y(data[last].views) + 4} className="fill-text text-[11px] font-semibold">
              hoje {formatCount(data[last].views)}
            </text>
          )}
          {data.length > 0 && <circle cx={x(last)} cy={y(data[last].views)} r="4" fill="var(--viz-series)" stroke="var(--surface-1)" strokeWidth="2" />}

          {active !== null && point && (
            <>
              <line x1={x(active)} x2={x(active)} y1={PAD.top} y2={y(0)} stroke="var(--text-muted)" strokeWidth="1" />
              <circle cx={x(active)} cy={y(point.views)} r="5" fill="var(--viz-series)" stroke="var(--surface-1)" strokeWidth="2" />
            </>
          )}
        </svg>
      )}

      {active !== null && point && (
        <div
          role="status"
          data-testid="daily-tooltip"
          className="pointer-events-none absolute top-0 min-w-32 -translate-x-1/2 rounded-xl border border-border bg-surface-2 px-3 py-2 text-center shadow-xl"
          style={{ left: Math.min(width - 70, Math.max(70, x(active))) }}
        >
          <p className="font-heading text-lg font-bold leading-tight text-text">{formatCount(point.views)}</p>
          <p className="text-[11px] text-text-muted">
            {point.views === 1 ? 'acesso' : 'acessos'} · {formatDayLong(point.date)}
          </p>
          {active === last && <p className="text-[11px] text-text-muted">hoje, ainda em andamento</p>}
        </div>
      )}
    </div>
  );
}
