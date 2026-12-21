import {
  cardPriceFromPix,
  charCount,
  formatMoneyInput,
  parseMoney,
  priceWarnings,
  toFormValues,
  toPayload,
  validateProduct,
  type ProductFormValues,
} from './product-form';

const filled = (over: Partial<ProductFormValues> = {}): ProductFormValues => ({
  ...toFormValues(),
  name: 'Relógio Xiaomi',
  pricePix: '299,90',
  ...over,
});

describe('parseMoney (formato brasileiro)', () => {
  it.each([
    ['1.599,90', 1599.9],
    ['1599,9', 1599.9],
    ['R$ 1.599', 1599],
    ['12.999.999,99', 12999999.99],
    ['99.90', 99.9],
    ['0', 0],
    ['  ', null],
  ])('%s → %s', (input, expected) => {
    expect(parseMoney(input)).toBe(expected);
  });

  it.each(['abc', '1,599.90', '10,999', '-5', '1.59.9', '100.000.000,00'])('rejects %s', (input) => {
    expect(parseMoney(input)).toBeNaN();
  });

  it('formats back the way it is typed', () => {
    expect(formatMoneyInput('1599')).toBe('1.599,00');
    expect(formatMoneyInput(null)).toBe('');
  });
});

describe('validateProduct', () => {
  it('accepts the minimum: name and Pix price', () => {
    expect(validateProduct(filled())).toEqual({});
  });

  // What broke production: texts over the database limit, with no message on screen.
  it('says how far over the limit each text is', () => {
    const errors = validateProduct(
      filled({ subtitle: 'x'.repeat(230), seoTitle: 'x'.repeat(181), seoDescription: 'x'.repeat(256), badge: 'x'.repeat(40) }),
    );
    expect(errors).toEqual({
      subtitle: 'Passou 30 caracteres do limite de 200.',
      seoTitle: 'Passou 1 caractere do limite de 180.',
      seoDescription: 'Passou 1 caractere do limite de 255.',
    });
  });

  it('requires a name and the Pix price, and checks money and installments', () => {
    expect(validateProduct(filled({ name: '  ', pricePix: '', priceFrom: 'abc', installmentMax: '24' }))).toEqual({
      name: 'Dê um nome ao produto.',
      pricePix: 'Informe o preço no Pix.',
      priceFrom: 'Valor inválido. Ex.: 1.599,90',
      installmentMax: 'Use um número de 1 a 18.',
    });
    expect(validateProduct(filled({ pricePix: 'abc' })).pricePix).toBe('Valor inválido. Ex.: 1.599,90');
  });

  it('refuses a Pix price whose card price would pass the database limit', () => {
    expect(validateProduct(filled({ pricePix: '96.000.000,00' }))).toEqual({});
    expect(validateProduct(filled({ pricePix: '97.000.000,00' })).pricePix).toMatch(/Valor alto demais/);
  });

  it('counts an emoji as one character, like the API', () => {
    expect(charCount('🔥✔️')).toBe(2);
  });
});

describe('priceWarnings', () => {
  it('flags offers that are not offers', () => {
    expect(priceWarnings(filled({ priceFrom: '100,00', pricePix: '400' }))).toEqual({
      priceFrom: 'O preço anterior deveria ser maior que o preço no Pix.',
    });
  });

  it('flags a free product', () => {
    expect(priceWarnings(filled({ pricePix: '0' }))).toEqual({ pricePix: 'Atenção: o produto vai aparecer por R$ 0,00.' });
  });

  it('is quiet when the prices make sense', () => {
    expect(priceWarnings(filled({ priceFrom: '399,90' }))).toEqual({});
  });
});

describe('cardPriceFromPix (o que fica salvo como preço atual)', () => {
  it('é o Pix mais a taxa do crédito à vista (3,69%), arredondado para cima', () => {
    expect(cardPriceFromPix(299.9)).toBe(311.4);
    expect(cardPriceFromPix(1599.99)).toBe(1661.3);
    expect(cardPriceFromPix(963.1)).toBe(1000);
  });
});

describe('toFormValues', () => {
  const stored = { pricePix: null, priceTo: '22.00' } as unknown as Parameters<typeof toFormValues>[0];

  it('cadastros antigos sem preço no Pix usam o preço antigo como base, como o site já faz', () => {
    expect(toFormValues(stored).pricePix).toBe('22,00');
    expect(toFormValues({ ...stored, pricePix: '19.00' } as never).pricePix).toBe('19,00');
  });
});

describe('toPayload', () => {
  it('sends a typed SKU trimmed and leaves an empty one for the API to number', () => {
    expect(toPayload(filled({ sku: ' IPH-15 ' }), 'create')).toMatchObject({ sku: 'IPH-15' });
    expect(JSON.parse(JSON.stringify(toPayload(filled(), 'create')))).not.toHaveProperty('sku');
    expect(toPayload(filled(), 'update')).toMatchObject({ sku: null });
  });

  it('sends the stock as a number, keeping zero, and clears it when emptied', () => {
    expect(toPayload(filled({ stock: '34' }), 'create')).toMatchObject({ stock: 34 });
    expect(toPayload(filled({ stock: '0' }), 'update')).toMatchObject({ stock: 0 });
    expect(toPayload(filled({ stock: '' }), 'update')).toMatchObject({ stock: null });
    expect(validateProduct(filled({ stock: '-1' })).stock).toBeDefined();
    expect(validateProduct(filled({ stock: '2,5' })).stock).toBeDefined();
  });

  it('leaves empty optional fields out when creating and never sends ordering', () => {
    const payload = JSON.parse(JSON.stringify(toPayload(filled({ priceFrom: '' }), 'create')));
    expect(payload).toEqual({
      name: 'Relógio Xiaomi',
      pricePix: 299.9,
      priceTo: 311.4,
      isFeatured: false,
      isSeminovo: false,
      status: 'published',
    });
    expect(payload).not.toHaveProperty('ordering');
  });

  it('sends the Seminovo tag, including when it is unchecked on an edit', () => {
    expect(toPayload(filled({ isSeminovo: true }), 'create')).toMatchObject({ isSeminovo: true });
    expect(toPayload(filled({ isSeminovo: false }), 'update')).toMatchObject({ isSeminovo: false });
  });

  it('sends null to really clear a field when updating', () => {
    const payload = toPayload(filled({ subtitle: '', brandId: '', priceFrom: '', badge: ' Novo ' }), 'update');
    expect(payload).toMatchObject({ subtitle: null, brandId: null, priceFrom: null, badge: 'Novo' });
  });

  it('converts ids and Brazilian prices', () => {
    expect(toPayload(filled({ brandId: '2', categoryId: '7', pricePix: '1.599,99', installmentMax: '12' }), 'create')).toMatchObject({
      brandId: 2,
      categoryId: 7,
      pricePix: 1599.99,
      priceTo: 1661.3,
      installmentMax: 12,
    });
  });
});
