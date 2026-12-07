import { SEMINOVOS_DEFAULTS, extraBadge, seminovosContent } from './seminovos';
import { buildCartMessage, buildSingleProductMessage, type WhatsAppMessageItem } from './whatsapp';

describe('textos da página Seminovos', () => {
  it('usa os textos do painel e volta ao padrão quando estão vazios', () => {
    expect(seminovosContent({ seminovos_titulo: ' Usados da loja ', seminovos_introducao: '   ' })).toEqual({
      titulo: 'Usados da loja',
      introducao: SEMINOVOS_DEFAULTS.introducao,
      imagem: null,
    });
  });
});

describe('selo do produto', () => {
  it('não repete a tag Seminovo, mas mantém outros selos', () => {
    expect(extraBadge({ badge: 'Semi-novo', isSeminovo: true })).toBeNull();
    expect(extraBadge({ badge: 'Impecável', isSeminovo: true })).toBe('Impecável');
    expect(extraBadge({ badge: 'Seminovo', isSeminovo: false })).toBe('Seminovo');
  });
});

describe('mensagem do WhatsApp', () => {
  const item: WhatsAppMessageItem = {
    name: 'iPhone 15 128GB',
    quantity: 1,
    unitPricePix: 2500,
    condition: 'pix',
    productUrl: 'https://exemplo/produto/iphone-15',
  };

  it('avisa a loja quando o aparelho é seminovo', () => {
    expect(buildSingleProductMessage({ ...item, isSeminovo: true })).toContain('Estado: *Seminovo*');
    expect(buildCartMessage([{ ...item, isSeminovo: true }])).toContain('iPhone 15 128GB (Seminovo)');
  });

  it('não fala em seminovo para produto novo', () => {
    expect(buildSingleProductMessage(item) + buildCartMessage([item])).not.toContain('Seminovo');
  });
});
