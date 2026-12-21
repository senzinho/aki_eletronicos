import { buildCatalogCsv } from './catalog-csv';
import type { Product } from './types';

const product = (data: Partial<Product>) =>
  ({
    id: 1,
    sku: '001',
    name: 'Protetor Facial FPS 50',
    slug: 'protetor-facial',
    subtitle: 'Pele oleosa · 50 g',
    description: null,
    category: { name: 'Skincare' },
    priceTo: '93.32',
    pricePix: '89.90',
    stock: 34,
    status: 'published',
    isSeminovo: false,
    ...data,
  }) as Product;

const lines = (products: Product[]) => buildCatalogCsv(products, 'https://loja.exemplo').split('\n');

describe('exportação do catálogo', () => {
  it('segue o cabeçalho e o formato do modelo', () => {
    expect(lines([product({})])).toEqual([
      '\uFEFFsku;nome;categoria;preco;estoque;detalhes;visivel;link',
      '001;Protetor Facial FPS 50;Skincare;89,90;34;Pele oleosa · 50 g;sim;https://loja.exemplo/produto/protetor-facial',
      '',
    ]);
  });

  it('protege ; e aspas e junta quebras de linha', () => {
    const [, row] = lines([product({ name: 'Cabo 1m; "turbo"', subtitle: null, description: 'Linha 1\r\n\nLinha 2' })]);
    expect(row).toContain(';"Cabo 1m; ""turbo""";');
    expect(row).toContain(';Linha 1 Linha 2;');
  });

  it('marca seminovo, esconde rascunho e usa priceTo sem preço Pix', () => {
    const [, row] = lines([
      product({ sku: '042', isSeminovo: true, status: 'draft', category: null, pricePix: null, priceTo: '1599.00', subtitle: null, stock: null }),
    ]);
    expect(row).toBe('042;Protetor Facial FPS 50;;1599,00;;Seminovo;não;');
  });

  it('mantém o estoque zero', () => {
    expect(lines([product({ stock: 0 })])[1].split(';')[4]).toBe('0');
  });

  it('corta descrições longas', () => {
    const [, row] = lines([product({ subtitle: null, description: 'a'.repeat(500) })]);
    expect(row.split(';')[5]).toBe(`${'a'.repeat(199)}…`);
  });
});
