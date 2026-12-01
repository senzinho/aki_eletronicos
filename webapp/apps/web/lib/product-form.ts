import type { Product } from './types';

/** Mirrors apps/api/src/products/product-limits.ts (the database column sizes). */
export const PRODUCT_LIMITS = {
  name: 160,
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
  subtitle: string;
  description: string;
  brandId: string;
  categoryId: string;
  priceFrom: string;
  priceTo: string;
  pricePix: string;
  installmentMax: string;
  installmentInterestFree: boolean;
  installmentNote: string;
  badge: string;
  isFeatured: boolean;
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
    subtitle: product?.subtitle ?? '',
    description: product?.description ?? '',
    brandId: product?.brandId ? String(product.brandId) : '',
    categoryId: product?.categoryId ? String(product.categoryId) : '',
    priceFrom: formatMoneyInput(product?.priceFrom),
    priceTo: formatMoneyInput(product?.priceTo),
    pricePix: formatMoneyInput(product?.pricePix),
    installmentMax: product?.installmentMax ? String(product.installmentMax) : '',
    installmentInterestFree: product?.installmentInterestFree ?? true,
    installmentNote: product?.installmentNote ?? '',
    badge: product?.badge ?? '',
    isFeatured: product?.isFeatured ?? false,
    status: product?.status ?? 'published',
    seoTitle: product?.seoTitle ?? '',
    seoDescription: product?.seoDescription ?? '',
  };
}

const LIMITED_FIELDS = ['name', 'subtitle', 'installmentNote', 'badge', 'seoTitle', 'seoDescription'] as const;

export function validateProduct(v: ProductFormValues): ProductFieldErrors {
  const errors: ProductFieldErrors = {};

  if (!v.name.trim()) errors.name = 'Dê um nome ao produto.';
  for (const field of LIMITED_FIELDS) {
    const over = charCount(v[field].trim()) - PRODUCT_LIMITS[field];
    if (over > 0) errors[field] = `Passou ${over} ${over === 1 ? 'caractere' : 'caracteres'} do limite de ${PRODUCT_LIMITS[field]}.`;
  }

  const invalidMoney = 'Valor inválido. Ex.: 1.599,90';
  const priceTo = parseMoney(v.priceTo);
  if (priceTo === null) errors.priceTo = 'Informe o preço atual.';
  else if (Number.isNaN(priceTo)) errors.priceTo = invalidMoney;
  if (Number.isNaN(parseMoney(v.priceFrom))) errors.priceFrom = invalidMoney;
  if (Number.isNaN(parseMoney(v.pricePix))) errors.pricePix = invalidMoney;

  if (v.installmentMax.trim()) {
    const n = Number(v.installmentMax);
    if (!Number.isInteger(n) || n < 1 || n > 18) errors.installmentMax = 'Use um número de 1 a 18.';
  }

  return errors;
}

/** Non-blocking hints about prices that look wrong. */
export function priceWarnings(v: ProductFormValues): Partial<Record<'priceFrom' | 'pricePix' | 'priceTo', string>> {
  const to = parseMoney(v.priceTo);
  const from = parseMoney(v.priceFrom);
  const pix = parseMoney(v.pricePix);
  const warnings: Partial<Record<'priceFrom' | 'pricePix' | 'priceTo', string>> = {};
  if (to === 0) warnings.priceTo = 'Atenção: o produto vai aparecer por R$ 0,00.';
  if (to && from && from <= to) warnings.priceFrom = 'O preço anterior deveria ser maior que o atual.';
  if (to && pix && pix > to) warnings.pricePix = 'O preço no Pix está maior que o preço atual.';
  return warnings;
}

/**
 * Builds the API body. On update, an emptied optional field is sent as null so it
 * is really cleared; on create it is simply left out.
 * Call only after validateProduct() returned no errors.
 */
export function toPayload(v: ProductFormValues, mode: 'create' | 'update'): Record<string, unknown> {
  const empty = mode === 'update' ? null : undefined;
  const text = (s: string) => (s.trim() === '' ? empty : s.trim());
  const id = (s: string) => (s ? Number(s) : empty);

  return {
    name: v.name.trim(),
    subtitle: text(v.subtitle),
    description: text(v.description),
    brandId: id(v.brandId),
    categoryId: id(v.categoryId),
    priceFrom: parseMoney(v.priceFrom) ?? empty,
    priceTo: parseMoney(v.priceTo),
    pricePix: parseMoney(v.pricePix) ?? empty,
    installmentMax: v.installmentMax.trim() ? Number(v.installmentMax) : empty,
    installmentInterestFree: v.installmentInterestFree,
    installmentNote: text(v.installmentNote),
    badge: text(v.badge),
    isFeatured: v.isFeatured,
    status: v.status,
    seoTitle: text(v.seoTitle),
    seoDescription: text(v.seoDescription),
  };
}
