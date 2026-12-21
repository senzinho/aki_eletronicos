import type { Product } from './types';

/** The admin's product search: name, SKU, brand, category or the "seminovo" tag. */
export function matchesSearch(p: Product, query: string): boolean {
  const q = query.trim().toLocaleLowerCase('pt-BR');
  if (!q) return true;
  return [p.name, p.sku, p.brand?.name, p.category?.name, p.isSeminovo ? 'seminovo' : null].some((v) => v?.toLocaleLowerCase('pt-BR').includes(q));
}
