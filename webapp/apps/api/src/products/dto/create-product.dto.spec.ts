import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateProductDto } from './create-product.dto.js';
import { UpdateProductDto } from './update-product.dto.js';
import { ReorderDto } from './reorder.dto.js';

async function messages(cls: new () => object, plain: object): Promise<string[]> {
  const errors = await validate(plainToInstance(cls, plain), { whitelist: true, forbidNonWhitelisted: true });
  return errors.flatMap((e) => Object.values(e.constraints ?? {}));
}

const valid = { name: 'Relógio Xiaomi', priceTo: 299.9 };

describe('CreateProductDto', () => {
  it('accepts a minimal product', async () => {
    expect(await messages(CreateProductDto, valid)).toEqual([]);
  });

  // The production bug: these were rejected with English messages the admin never saw.
  it.each([
    ['name', 161, 'Nome: use no máximo 160 caracteres.'],
    ['subtitle', 201, 'Subtítulo: use no máximo 200 caracteres.'],
    ['badge', 41, 'Selo: use no máximo 40 caracteres.'],
    ['seoTitle', 181, 'Título SEO: use no máximo 180 caracteres.'],
    ['seoDescription', 256, 'Descrição SEO: use no máximo 255 caracteres.'],
    ['installmentNote', 161, 'Observação do parcelamento: use no máximo 160 caracteres.'],
  ])('explains in Portuguese when %s is too long', async (field, length, expected) => {
    expect(await messages(CreateProductDto, { ...valid, [field]: 'x'.repeat(length) })).toContain(expected);
  });

  it.each([
    [{ priceTo: -1 }, 'Preço atual: informe um valor válido.'],
    [{ priceTo: 100_000_000 }, 'Preço atual: informe um valor válido.'],
    [{ priceTo: 10.999 }, 'Preço atual: informe um valor válido.'],
    [{ installmentMax: 0 }, 'Parcelas: o mínimo é 1.'],
    [{ installmentMax: 19 }, 'Parcelas: o máximo é 18.'],
  ])('rejects %o', async (override, expected) => {
    expect(await messages(CreateProductDto, { ...valid, ...override })).toContain(expected);
  });
});

describe('UpdateProductDto', () => {
  it('lets optional fields be cleared with null, keeping null (not 0)', async () => {
    const plain = { subtitle: null, brandId: null, categoryId: null, priceFrom: null, pricePix: null, installmentMax: null };
    expect(await messages(UpdateProductDto, plain)).toEqual([]);
    expect(plainToInstance(UpdateProductDto, plain)).toMatchObject(plain);
  });
});

describe('ReorderDto', () => {
  it('requires a non-empty list of unique positive integers', async () => {
    expect(await messages(ReorderDto, { ids: [3, 1, 2] })).toEqual([]);
    expect(await messages(ReorderDto, { ids: [] })).not.toEqual([]);
    expect(await messages(ReorderDto, { ids: [1, 1] })).toContain('A lista tem itens repetidos.');
    expect(await messages(ReorderDto, { ids: [1, 'a'] })).toContain('Item inválido na lista.');
  });
});
