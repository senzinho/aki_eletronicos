/**
 * Limits mirrored from database/schema.sql. The admin form keeps the same values
 * in apps/web/lib/product-form.ts — change both together.
 */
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

/** DECIMAL(10,2) ceiling. */
export const MAX_PRICE = 99_999_999.99;

export const maxLengthMessage = (field: string, max: number) => `${field}: use no máximo ${max} caracteres.`;
