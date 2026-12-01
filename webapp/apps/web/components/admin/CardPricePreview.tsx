import clsx from 'clsx';
import { CreditCard } from 'lucide-react';
import { cardQuotes, fromCents, MAX_CARD_INSTALLMENTS } from '../../lib/card-fees';
import { formatPrice } from '../../lib/format';

function label(modality: 'debit' | number): string {
  if (modality === 'debit') return 'Débito';
  return modality === 1 ? 'Crédito à vista (1x)' : `Crédito ${modality}x`;
}

const percent = (value: number) => `${value.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`;

/**
 * What the customer pays on the card for a Pix (net) price, one row per modality.
 * Read-only: it is the same calculation the store uses, so what is shown here is what the site charges.
 */
export function CardPricePreview({ pixCents, maxInstallments }: { pixCents: number | null; maxInstallments: number }) {
  const quotes = pixCents === null ? [] : cardQuotes(pixCents, maxInstallments);
  const credit1x = quotes.find((q) => q.modality === 1);
  const last = quotes.at(-1);

  return (
    <details open data-testid="card-preview" className="rounded-xl border border-border bg-surface-1">
      <summary className="flex cursor-pointer list-none flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3 text-sm [&::-webkit-details-marker]:hidden">
        <CreditCard size={16} className="shrink-0 text-aki-green-400" aria-hidden="true" />
        <span className="font-semibold text-text">Preço no cartão (calculado)</span>
        {credit1x && last && last.modality !== 1 && (
          <span className="text-xs text-text-muted">
            1x {formatPrice(fromCents(credit1x.totalCents))} · {last.modality}x {formatPrice(fromCents(last.installmentCents))}
          </span>
        )}
      </summary>

      <div className="border-t border-border px-4 pb-4 pt-3">
        {pixCents === null ? (
          <p className="text-sm text-text-muted">Informe o preço no Pix para ver os valores no cartão.</p>
        ) : (
          <>
            <p className="mb-3 text-xs text-text-muted">
              O Pix é o valor que a loja recebe. No cartão a taxa da maquininha é repassada ao cliente e cada valor é arredondado para
              cima, ao centavo.
            </p>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[17rem] text-left text-xs tabular-nums sm:min-w-[22rem] sm:text-sm">
                <thead className="text-xs text-text-muted">
                  <tr className="border-b border-border">
                    <th className="py-1.5 pr-3 font-medium">Forma</th>
                    <th className="hidden py-1.5 pr-3 text-right font-medium sm:table-cell">Taxa</th>
                    <th className="py-1.5 pr-3 text-right font-medium">Parcela</th>
                    <th className="py-1.5 text-right font-medium">Total</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="border-b border-border bg-aki-green-500/10" data-modality="pix">
                    <td className="py-1.5 pl-2 pr-3 font-semibold text-text">Pix (você recebe)</td>
                    <td className="hidden py-1.5 pr-3 text-right text-text-muted sm:table-cell">—</td>
                    <td className="py-1.5 pr-3 text-right text-text-muted">—</td>
                    <td className="whitespace-nowrap py-1.5 pr-2 text-right font-semibold text-aki-green-400">{formatPrice(fromCents(pixCents))}</td>
                  </tr>
                  {quotes.map((q) => (
                    <tr key={q.modality} data-modality={q.modality} className="border-b border-border last:border-0">
                      <td className="py-1.5 pl-2 pr-3 text-text">
                        {label(q.modality)}
                        {/* on a phone the fee drops under the name to leave room for the amounts */}
                        <span className="block text-[11px] text-text-muted sm:hidden">taxa {percent(q.feePercent)}</span>
                      </td>
                      <td className="hidden py-1.5 pr-3 text-right text-text-muted sm:table-cell">{percent(q.feePercent)}</td>
                      <td className={clsx('whitespace-nowrap py-1.5 pr-3 text-right', q.installments > 1 ? 'text-text' : 'text-text-muted')}>
                        {q.installments > 1 ? `${q.installments}x ${formatPrice(fromCents(q.installmentCents))}` : '—'}
                      </td>
                      <td className="whitespace-nowrap py-1.5 pr-2 text-right text-text">{formatPrice(fromCents(q.totalCents))}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {maxInstallments < MAX_CARD_INSTALLMENTS && (
              <p className="mt-2 text-xs text-text-muted">Mostrando até {maxInstallments}x, o limite de parcelas deste produto.</p>
            )}
          </>
        )}
      </div>
    </details>
  );
}
