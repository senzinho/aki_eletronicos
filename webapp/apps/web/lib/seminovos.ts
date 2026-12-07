import type { SiteSettings } from './types';

/** Shown on /seminovos while the shop hasn't written its own texts in the admin panel. */
export const SEMINOVOS_DEFAULTS = {
  titulo: 'Seminovos: mais tecnologia pagando menos.',
  introducao:
    'Aparelhos usados à venda na Aki Eletrônicos. Veja as fotos e os detalhes de cada um e tire suas dúvidas pelo WhatsApp antes de comprar.',
};

export const SEMINOVOS_LIMITS = { titulo: 90, introducao: 400 };

/** The product's own badge ("Selo"), unless it only repeats the Seminovo tag already shown. */
export function extraBadge(product: { badge: string | null; isSeminovo: boolean }): string | null {
  if (product.isSeminovo && /^semi[- ]?novos?$/i.test(product.badge?.trim() ?? '')) return null;
  return product.badge;
}

/** The page texts; an empty or blank setting falls back to the default. */
export function seminovosContent(s: SiteSettings) {
  return {
    titulo: s.seminovos_titulo?.trim() || SEMINOVOS_DEFAULTS.titulo,
    introducao: s.seminovos_introducao?.trim() || SEMINOVOS_DEFAULTS.introducao,
    imagem: s.seminovos_imagem || null,
  };
}
