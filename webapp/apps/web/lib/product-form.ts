import { cardQuote, fromCents, toCents } from './card-fees';
import type { Product } from './types';

/** Mirrors apps/api/src/products/product-limits.ts (the database column sizes). */
export const PRODUCT_LIMITS = {
  name: 160,
  sku: 40,
  subtitle: 200,
  installmentNote: 160,
  badge: 40,
  seoTitle: 180,
  seoDescription: 255,
  variant: 60,
} as const;

const MAX_PRICE = 99_999_999.99;

export interface ProductFormValues {
  name: string;
  /** product code; empty = the API assigns the next number */
  sku: string;
  subtitle: string;
  description: string;
  brandId: string;
  categoryId: string;
  priceFrom: string;
  /** What the shop wants to receive (net). Every card price is calculated from it. */
  pricePix: string;
  /** units on hand; empty = not informed */
  stock: string;
  installmentMax: string;
  installmentNote: string;
  badge: string;
  isFeatured: boolean;
  /** the "Seminovo" tag: the item is listed only on /seminovos */
  isSeminovo: boolean;
  status: 'published' | 'draft';
  seoTitle: string;
  seoDescription: string;
}

export type ProductFieldErrors = Partial<Record<keyof ProductFormValues, string>>;

/** Counts characters the way the API does (emoji = 1). */
export function charCount(text: string): number {
  return [...text.replace(/[︎️]/g, '')].length;
}

/**
 * Brazilian money input: "1.599,90", "1599,9", "R$ 1.599" or "99.90".
 * Returns null when empty and NaN when it isn't a valid amount.
 */
export function parseMoney(input: string): number | null {
  let s = input.replace(/R\$|\s/g, '');
  if (s === '') return null;
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, ''); // "1.599" = mil e quinhentos…
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return NaN;
  const n = Number(s);
  return n <= MAX_PRICE ? n : NaN;
}

export function formatMoneyInput(value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === '') return '';
  const n = Number(value);
  if (!Number.isFinite(n)) return '';
  return n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function toFormValues(product?: Product): ProductFormValues {
  return {
    name: product?.name ?? '',
    sku: product?.sku ?? '',
    subtitle: product?.subtitle ?? '',
    description: product?.description ?? '',
    brandId: product?.brandId ? String(product.brandId) : '',
    categoryId: product?.categoryId ? String(product.categoryId) : '',
    priceFrom: formatMoneyInput(product?.priceFrom),
    // Products saved before the Pix-first pricing may only have the old price: the site treats it as the Pix price.
    pricePix: formatMoneyInput(product?.pricePix ?? product?.priceTo),
    stock: String(product?.stock ?? ''),
    installmentMax: product?.installmentMax ? String(product.installmentMax) : '',
    installmentNote: product?.installmentNote ?? '',
    badge: product?.badge ?? '',
    isFeatured: product?.isFeatured ?? false,
    isSeminovo: product?.isSeminovo ?? false,
    status: product?.status ?? 'published',
    seoTitle: product?.seoTitle ?? '',
    seoDescription: product?.seoDescription ?? '',
  };
}

const LIMITED_FIELDS = ['name', 'sku', 'subtitle', 'installmentNote', 'badge', 'seoTitle', 'seoDescription'] as const;

export function validateProduct(v: ProductFormValues): ProductFieldErrors {
  const errors: ProductFieldErrors = {};

  if (!v.name.trim()) errors.name = 'Dê um nome ao produto.';
  for (const field of LIMITED_FIELDS) {
    const over = charCount(v[field].trim()) - PRODUCT_LIMITS[field];
    if (over > 0) errors[field] = `Passou ${over} ${over === 1 ? 'caractere' : 'caracteres'} do limite de ${PRODUCT_LIMITS[field]}.`;
  }

  const invalidMoney = 'Valor inválido. Ex.: 1.599,90';
  const pix = parseMoney(v.pricePix);
  if (pix === null) errors.pricePix = 'Informe o preço no Pix.';
  else if (Number.isNaN(pix)) errors.pricePix = invalidMoney;
  else if (cardPriceFromPix(pix) > MAX_PRICE) errors.pricePix = 'Valor alto demais: com a taxa do cartão passa de R$ 99.999.999,99.';
  if (Number.isNaN(parseMoney(v.priceFrom))) errors.priceFrom = invalidMoney;

  if (v.stock.trim() && !/^\d{1,6}$/.test(v.stock.trim())) errors.stock = 'Use um número inteiro, de 0 a 999999.';

  if (v.installmentMax.trim()) {
    const n = Number(v.installmentMax);
    if (!Number.isInteger(n) || n < 1 || n > 18) errors.installmentMax = 'Use um número de 1 a 18.';
  }

  return errors;
}

/** The credit-in-one-payment price for a Pix (net) price: what `priceTo` stores. */
export function cardPriceFromPix(pix: number): number {
  return fromCents(cardQuote(toCents(pix), 1)!.totalCents);
}

/** Non-blocking hints about prices that look wrong. */
export function priceWarnings(v: ProductFormValues): Partial<Record<'priceFrom' | 'pricePix', string>> {
  const from = parseMoney(v.priceFrom);
  const pix = parseMoney(v.pricePix);
  const warnings: Partial<Record<'priceFrom' | 'pricePix', string>> = {};
  if (pix === 0) warnings.pricePix = 'Atenção: o produto vai aparecer por R$ 0,00.';
  if (pix && from && from <= pix) warnings.priceFrom = 'O preço anterior deveria ser maior que o preço no Pix.';
  return warnings;
}

/**
 * Builds the API body. On update, an emptied optional field is sent as null so it
 * is really cleared; on create it is simply left out.
 * Call only after validateProduct() returned no errors.
 */
export function toPayload(v: ProductFormValues, mode: 'create' | 'update'): Record<string, unknown> {
  const empty = mode === 'update' ? null : undefined;
  const pix = parseMoney(v.pricePix) as number;
  const text = (s: string) => (s.trim() === '' ? empty : s.trim());
  const id = (s: string) => (s ? Number(s) : empty);

  return {
    name: v.name.trim(),
    sku: text(v.sku),
    subtitle: text(v.subtitle),
    description: text(v.description),
    brandId: id(v.brandId),
    categoryId: id(v.categoryId),
    priceFrom: parseMoney(v.priceFrom) ?? empty,
    // The Pix price is the source; `priceTo` keeps the card price in one payment (Pix + fee) so
    // sorting and filtering by price keep working. The other card prices are calculated when shown.
    priceTo: cardPriceFromPix(pix),
    pricePix: pix,
    stock: v.stock.trim() ? Number(v.stock) : empty,
    installmentMax: v.installmentMax.trim() ? Number(v.installmentMax) : empty,
    installmentNote: text(v.installmentNote),
    badge: text(v.badge),
    isFeatured: v.isFeatured,
    isSeminovo: v.isSeminovo,
    status: v.status,
    seoTitle: text(v.seoTitle),
    seoDescription: text(v.seoDescription),
  };
}
