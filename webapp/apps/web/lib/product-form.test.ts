import {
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
  priceTo: '299,90',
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
  it('accepts the minimum: name and price', () => {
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

  it('requires a name and a price, and checks money and installments', () => {
    expect(validateProduct(filled({ name: '  ', priceTo: '', pricePix: 'abc', installmentMax: '24' }))).toEqual({
      name: 'Dê um nome ao produto.',
      priceTo: 'Informe o preço atual.',
      pricePix: 'Valor inválido. Ex.: 1.599,90',
      installmentMax: 'Use um número de 1 a 18.',
    });
  });

  it('counts an emoji as one character, like the API', () => {
    expect(charCount('🔥✔️')).toBe(2);
  });
});

describe('priceWarnings', () => {
  it('flags offers that are not offers', () => {
    expect(priceWarnings(filled({ priceFrom: '100,00', pricePix: '400' }))).toEqual({
      priceFrom: 'O preço anterior deveria ser maior que o atual.',
      pricePix: 'O preço no Pix está maior que o preço atual.',
    });
  });
});

describe('toPayload', () => {
  it('leaves empty optional fields out when creating and never sends ordering', () => {
    const payload = JSON.parse(JSON.stringify(toPayload(filled({ priceFrom: '' }), 'create')));
    expect(payload).toEqual({
      name: 'Relógio Xiaomi',
      priceTo: 299.9,
      installmentInterestFree: true,
      isFeatured: false,
      status: 'published',
    });
    expect(payload).not.toHaveProperty('ordering');
  });

  it('sends null to really clear a field when updating', () => {
    const payload = toPayload(filled({ subtitle: '', brandId: '', priceFrom: '', badge: ' Novo ' }), 'update');
    expect(payload).toMatchObject({ subtitle: null, brandId: null, priceFrom: null, badge: 'Novo' });
  });

  it('converts ids and Brazilian prices', () => {
    expect(toPayload(filled({ brandId: '2', categoryId: '7', priceTo: '1.599,99', installmentMax: '12' }), 'create')).toMatchObject({
      brandId: 2,
      categoryId: 7,
      priceTo: 1599.99,
      installmentMax: 12,
    });
  });
});
