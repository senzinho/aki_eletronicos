import type { Product } from './types';

/** Columns, in order, of the catalog model file ("modelo-catalogo.csv"). */
const HEADER = ['sku', 'nome', 'categoria', 'preco', 'estoque', 'detalhes', 'visivel', 'link'];

const DETAILS_MAX = 200;

const oneLine = (text: string | null | undefined) => (text ?? '').replace(/\s+/g, ' ').trim();

/** The site has no SKU: the product id gives a code that stays the same between exports. */
const sku = (id: number) => `AKI-${String(id).padStart(4, '0')}`;

/** Subtitle, or else the start of the description; pre-owned items are always marked. */
function details(p: Product): string {
  let text = oneLine(p.subtitle) || oneLine(p.description);
  const chars = Array.from(text);
  if (chars.length > DETAILS_MAX) text = `${chars.slice(0, DETAILS_MAX - 1).join('').trimEnd()}…`;
  return [p.isSeminovo ? 'Seminovo' : '', text].filter(Boolean).join(' · ');
}

const cell = (value: string) => (/[;"\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value);

/**
 * The products as a CSV in the model's format: `;` between columns, comma for cents and a BOM
 * so Excel reads the accents. `estoque` is empty for products without a quantity informed.
 */
export function buildCatalogCsv(products: Product[], siteUrl: string): string {
  const rows = products.map((p) => [
    sku(p.id),
    oneLine(p.name),
    oneLine(p.category?.name),
    // The Pix price is the one typed in the admin; card prices are derived from it.
    Number(p.pricePix ?? p.priceTo).toFixed(2).replace('.', ','),
    String(p.stock ?? ''),
    details(p),
    p.status === 'published' ? 'sim' : 'não',
    // Drafts have no public page to link to.
    p.status === 'published' ? `${siteUrl}/produto/${p.slug}` : '',
  ]);
  return `\uFEFF${[HEADER, ...rows].map((row) => row.map(cell).join(';')).join('\n')}\n`;
}

export function downloadCatalogCsv(products: Product[]) {
  const blob = new Blob([buildCatalogCsv(products, window.location.origin)], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `catalogo-aki-${new Date().toLocaleDateString('en-CA')}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Revoking right away can cancel the download in some browsers.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
