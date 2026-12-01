import {
  cardFeePercent,
  cardQuote,
  cardQuotes,
  chargeFor,
  hasCardFee,
  installmentOptions,
  toCents,
} from './card-fees';

// Expected values were computed independently with exact fractions (Python's Fraction),
// following the client's rule: pix / (1 − fee) [/ n], rounded UP to the cent.
const quoteOf = (pix: string, modality: 'debit' | number) => {
  const q = cardQuote(toCents(Number(pix)), modality)!;
  return { installment: q.installmentCents / 100, total: q.totalCents / 100 };
};

describe('tabela de taxas do cliente', () => {
  it.each([
    ['debit', 1.6],
    [1, 3.69],
    [2, 4.87],
    [6, 7.43],
    [7, 8.84],
    [12, 11.88],
    [13, 12.47],
    [14, 12.47],
    [15, 13.64],
    [18, 15.36],
  ] as const)('%s → %s%%', (modality, percent) => {
    expect(cardFeePercent(modality)).toBe(percent);
  });

  it('cobre débito e crédito de 1x a 18x, e nada além disso', () => {
    expect(hasCardFee('debit')).toBe(true);
    for (let n = 1; n <= 18; n++) expect(hasCardFee(n)).toBe(true);
    expect(hasCardFee(0)).toBe(false);
    expect(hasCardFee(19)).toBe(false);
    expect(cardFeePercent(19)).toBeUndefined();
  });

  it('modalidade fora da tabela não tem preço: é preciso pedir a taxa', () => {
    expect(cardQuote(100_000, 19)).toBeNull();
    expect(cardQuote(100_000, 0)).toBeNull();
  });
});

describe('cardQuote: repassa a taxa e arredonda para cima', () => {
  it('pagamento único: pix ÷ (1 − taxa)', () => {
    expect(quoteOf('1000', 'debit')).toEqual({ installment: 1016.27, total: 1016.27 });
    expect(quoteOf('1000', 1)).toEqual({ installment: 1038.32, total: 1038.32 });
    expect(quoteOf('1599', 1)).toEqual({ installment: 1660.27, total: 1660.27 });
  });

  it('parcelado: divide por (1 − taxa), depois pelo número de parcelas; total = parcela arredondada × parcelas', () => {
    expect(quoteOf('1000', 2)).toEqual({ installment: 525.6, total: 1051.2 });
    expect(quoteOf('1000', 12)).toEqual({ installment: 94.57, total: 1134.84 });
    expect(quoteOf('1000', 18)).toEqual({ installment: 65.64, total: 1181.52 });
    expect(quoteOf('1599', 12)).toEqual({ installment: 151.22, total: 1814.64 });
  });

  it('valor que já fecha exato não ganha centavo (sem ruído de ponto flutuante)', () => {
    // 963,10 / 0,9631 = 1.000,00 ; 98,40 / 0,984 = 100,00 ; 951,30 / 0,9513 = 1.000,00 → 2 × 500,00
    expect(quoteOf('963.10', 1)).toEqual({ installment: 1000, total: 1000 });
    expect(quoteOf('98.40', 'debit')).toEqual({ installment: 100, total: 100 });
    expect(quoteOf('951.30', 2)).toEqual({ installment: 500, total: 1000 });
  });

  it('arredonda sempre para cima, mesmo para frações minúsculas', () => {
    expect(quoteOf('0.01', 1)).toEqual({ installment: 0.02, total: 0.02 });
    expect(quoteOf('0.01', 18)).toEqual({ installment: 0.01, total: 0.18 });
  });

  it('preço zero custa zero e valores muito altos continuam exatos', () => {
    expect(quoteOf('0', 12)).toEqual({ installment: 0, total: 0 });
    const big = cardQuote(toCents(99_999_999.99), 1)!;
    // 99.999.999,99 / 0,9631 = 103.831.377,84 (calculado à parte, com frações exatas)
    expect(big.totalCents).toBe(10_383_137_784);
  });

  it('rejeita centavos inválidos', () => {
    expect(cardQuote(10.5, 1)).toBeNull();
    expect(cardQuote(-1, 1)).toBeNull();
  });

  it('devolve também a taxa e o número de pagamentos', () => {
    expect(cardQuote(100_000, 'debit')).toMatchObject({ installments: 1, feePercent: 1.6 });
    expect(cardQuote(100_000, 12)).toMatchObject({ installments: 12, feePercent: 11.88 });
  });
});

describe('cardQuotes', () => {
  it('lista débito + 1x…18x por padrão', () => {
    const list = cardQuotes(100_000);
    expect(list).toHaveLength(19);
    expect(list[0].modality).toBe('debit');
    expect(list.at(-1)?.modality).toBe(18);
  });

  it('respeita o limite de parcelas do produto', () => {
    expect(cardQuotes(100_000, 6).map((q) => q.modality)).toEqual(['debit', 1, 2, 3, 4, 5, 6]);
    expect(cardQuotes(100_000, 99)).toHaveLength(19);
  });

  it('o cliente nunca paga menos que o exato, e o arredondamento passa no máximo 1 centavo por parcela', () => {
    for (const pix of [100_000, 159_900, 12_345, 1, 999_999]) {
      for (const q of cardQuotes(pix)) {
        const keep = 10000 - Math.round(q.feePercent * 100); // o que sobra da venda depois da taxa, em 1/10000
        const exact = pix * 10000; // total exato × keep
        const paid = q.totalCents * keep;
        expect(paid).toBeGreaterThanOrEqual(exact);
        expect(paid - exact).toBeLessThan(q.installments * keep);
      }
    }
  });

  it('13x e 14x têm a mesma taxa na tabela, então 14x pode sair centavos mais barato que 13x', () => {
    const q13 = cardQuote(100_000, 13)!;
    const q14 = cardQuote(100_000, 14)!;
    expect(q13.feePercent).toBe(q14.feePercent);
    expect(q14.totalCents).toBeLessThanOrEqual(q13.totalCents);
  });
});

describe('installmentOptions', () => {
  it('vai de 1 até o limite do produto, no máximo 18', () => {
    expect(installmentOptions(3)).toEqual([1, 2, 3]);
    expect(installmentOptions(null)).toHaveLength(18);
    expect(installmentOptions(undefined)).toHaveLength(18);
    expect(installmentOptions(40)).toHaveLength(18);
    expect(installmentOptions(0)).toEqual([1]);
  });
});

describe('chargeFor (uma linha da seleção)', () => {
  it('Pix: valor líquido × quantidade, sem taxa', () => {
    expect(chargeFor(1599, 1, 'pix')).toEqual({ total: 1599, installment: null, installments: 1 });
    expect(chargeFor(299.9, 3, 'pix').total).toBe(899.7);
  });

  it('cartão à vista e parcelado, em cima do total da linha', () => {
    expect(chargeFor(1000, 1, 'parcelado', 1)).toEqual({ total: 1038.32, installment: 1038.32, installments: 1 });
    expect(chargeFor(1000, 1, 'parcelado', 12)).toEqual({ total: 1134.84, installment: 94.57, installments: 12 });
    // 2 unidades = 2.000,00 no Pix; a taxa é cobrada sobre a venda toda.
    expect(chargeFor(1000, 2, 'parcelado', 1).total).toBe(2076.63);
    expect(chargeFor(1000, 2, 'parcelado', 12)).toEqual({ total: 2269.68, installment: 189.14, installments: 12 });
  });

  it('sem número de parcelas, trata como cartão à vista', () => {
    expect(chargeFor(1000, 1, 'parcelado')).toMatchObject({ installments: 1, total: 1038.32 });
    expect(chargeFor(1000, 1, 'parcelado', null)).toMatchObject({ installments: 1, total: 1038.32 });
  });

  it('parcelas fora de 1–18 (carrinho antigo) nunca ficam abaixo da tabela', () => {
    expect(chargeFor(1000, 1, 'parcelado', 24).installments).toBe(18);
    expect(chargeFor(1000, 1, 'parcelado', 0).installments).toBe(1);
    expect(chargeFor(1000, 1, 'parcelado', Number.NaN).installments).toBe(1);
  });
});
