import clsx from 'clsx';
import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react';
import type { Delta } from '../../../lib/traffic';

/** Change against the previous period: arrow + text, never colour alone. */
export function DeltaBadge({ delta }: { delta: Delta }) {
  const Icon = delta.direction === 'up' ? ArrowUpRight : delta.direction === 'down' ? ArrowDownRight : Minus;
  const text =
    delta.percent === null ? (delta.direction === 'up' ? 'novo' : 'sem mudança') : `${delta.percent > 0 ? '+' : ''}${delta.percent}%`;
  return (
    <span
      className={clsx(
        'inline-flex items-center gap-0.5 text-xs font-semibold',
        delta.direction === 'up' && 'text-(--viz-up)',
        delta.direction === 'down' && 'text-danger',
        delta.direction === 'flat' && 'text-text-muted',
      )}
    >
      <Icon size={13} strokeWidth={2.4} aria-hidden="true" />
      {text}
    </span>
  );
}
