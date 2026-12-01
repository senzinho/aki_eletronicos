/**
 * Card pricing. The Pix price is the NET amount the shop wants to receive; every card
 * price is that amount with the card machine's fee passed on in full:
 *
 *   single payment (debit, credit 1x):  pix / (1 − fee)
 *   instalments (2x…18x):               pix / (1 − fee) / n
 *
 * Nothing is rounded along the way. The single payment, or each instalment, is rounded UP
 * to the cent, and the total of an instalment plan is that rounded instalment × n.
 *
 * All the arithmetic is done on integers (cents and hundredths of a percent) so a price that
 * divides exactly never gains a cent from floating point noise (e.g. 963,10 at 3,69% is
 * exactly 1.000,00, not 1.000,01). The biggest intermediate value is 99.999.999,99 in cents
 * × 10.000 ≈ 1e14, far below the 9e15 where JavaScript integers stop being exact.
 */

/** Total fee of the sale per modality, in hundredths of a percent (3,69% = 369). */
const FEE_BASIS_POINTS = {
  debit: 160,
  1: 369,
  2: 487,
  3: 552,
  4: 616,
  5: 680,
  6: 743,
  7: 884,
  8: 946,
  9: 1007,
  10: 1068,
  11: 1129,
  12: 1188,
  13: 1247,
  14: 1247,
  15: 1364,
  16: 1422,
  17: 1479,
  18: 1536,
} as const;

export const MAX_CARD_INSTALLMENTS = 18;

export type CardModality = 'debit' | number;

export interface CardQuote {
  modality: CardModality;
  /** Number of payments: 1 for debit and for credit in one payment. */
  installments: number;
  /** Fee of the modality, in percent (3.69). */
  feePercent: number;
  /** Value of each payment, in cents (already rounded up). */
  installmentCents: number;
  /** What the customer pays in the end, in cents (installmentCents × installments). */
  totalCents: number;
}

/** Reais → cents. Prices come from money inputs, so they never have more than 2 decimals. */
export function toCents(reais: number): number {
  return Math.round(reais * 100);
}

export function fromCents(cents: number): number {
  return cents / 100;
}

/** ceil(a / b) for non-negative integers, exact (the remainder check undoes any float rounding of a / b). */
function ceilDiv(a: number, b: number): number {
  let q = Math.floor(a / b);
  let r = a - q * b;
  while (r < 0) {
    q -= 1;
    r += b;
  }
  while (r >= b) {
    q += 1;
    r -= b;
  }
  return r === 0 ? q : q + 1;
}

function basisPoints(modality: CardModality): number | undefined {
  return (FEE_BASIS_POINTS as Record<string, number | undefined>)[String(modality)];
}

/** Fee of a modality in percent, or undefined when the table has no such modality. */
export function cardFeePercent(modality: CardModality): number | undefined {
  const bp = basisPoints(modality);
  return bp === undefined ? undefined : bp / 100;
}

/** Whether the fee table covers this modality (an unknown one needs its fee before pricing). */
export function hasCardFee(modality: CardModality): boolean {
  return basisPoints(modality) !== undefined;
}

/**
 * Prices a card payment from the net (Pix) price, in cents.
 * Returns null for a modality outside the table: ask for the fee instead of guessing one.
 */
export function cardQuote(pixCents: number, modality: CardModality): CardQuote | null {
  const bp = basisPoints(modality);
  if (bp === undefined || !Number.isInteger(pixCents) || pixCents < 0) return null;
  const installments = modality === 'debit' ? 1 : modality;

  // pix / (1 − bp/10000) / n  =  pix × 10000 / ((10000 − bp) × n), rounded up to the cent.
  const installmentCents = ceilDiv(pixCents * 10000, (10000 - bp) * installments);

  return { modality, installments, feePercent: bp / 100, installmentCents, totalCents: installmentCents * installments };
}

/** Every modality the shop offers: debit, then credit in 1x … `maxInstallments`x. */
export function cardQuotes(pixCents: number, maxInstallments: number = MAX_CARD_INSTALLMENTS): CardQuote[] {
  const modalities: CardModality[] = ['debit'];
  for (let n = 1; n <= Math.min(maxInstallments, MAX_CARD_INSTALLMENTS); n++) modalities.push(n);
  return modalities.map((m) => cardQuote(pixCents, m)).filter((q): q is CardQuote => q !== null);
}

/** The instalment counts a product offers: 1 … its limit, never past the fee table. */
export function installmentOptions(maxInstallments?: number | null): number[] {
  const max = Math.min(Math.max(1, maxInstallments ?? MAX_CARD_INSTALLMENTS), MAX_CARD_INSTALLMENTS);
  return Array.from({ length: max }, (_, i) => i + 1);
}

export interface Charge {
  /** What the customer pays for the whole line, in reais. */
  total: number;
  /** Value of each payment, in reais; null when paying with Pix. */
  installment: number | null;
  /** Number of payments (1 for Pix). */
  installments: number;
}

/**
 * What a line of the selection costs: `quantity` units at the Pix price, paid with Pix or
 * on the card. The card fee applies to the whole sale, so it is priced on the line total.
 */
export function chargeFor(
  unitPricePix: number,
  quantity: number,
  condition: 'pix' | 'parcelado',
  installments?: number | null,
): Charge {
  const pixCents = toCents(unitPricePix) * Math.max(1, quantity);
  if (condition === 'pix') return { total: fromCents(pixCents), installment: null, installments: 1 };

  // The screens only offer 1…18 (and a product's limit is validated to that range), so this clamp
  // only guards stale data, such as a cart saved by an older version. It never prices below the table.
  const n = Math.min(MAX_CARD_INSTALLMENTS, Math.max(1, Math.trunc(installments ?? 1) || 1));
  const quote = cardQuote(pixCents, n)!;
  return { total: fromCents(quote.totalCents), installment: fromCents(quote.installmentCents), installments: quote.installments };
}
