import { ConflictException, NotFoundException } from '@nestjs/common';
import { vi } from 'vitest';
import { ProductsService } from './products.service.js';
import type { PrismaService } from '../prisma/prisma.service.js';

function makePrisma() {
  return {
    product: {
      aggregate: vi.fn(),
      findFirst: vi.fn().mockResolvedValue(null),
      findUnique: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn((args) => args),
      update: vi.fn((args) => args),
    },
    productImage: {
      aggregate: vi.fn(),
      findFirst: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn((args) => args),
      update: vi.fn((args) => args),
      delete: vi.fn((args) => args),
    },
    $transaction: vi.fn(async (ops: unknown[]) => ops),
    siteSetting: {
      findUnique: vi.fn().mockResolvedValue(null),
      upsert: vi.fn(),
    },
  };
}

describe('ProductsService', () => {
  let prisma: ReturnType<typeof makePrisma>;
  let service: ProductsService;

  beforeEach(() => {
    prisma = makePrisma();
    service = new ProductsService(prisma as unknown as PrismaService);
  });

  it('creates new products at the top of the list, ignoring any ordering sent', async () => {
    prisma.product.aggregate.mockResolvedValue({ _min: { ordering: 1 } });
    await service.create({ name: 'Relógio Xiaomi', priceTo: 10, ordering: 99 });
    expect(prisma.product.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ slug: 'relogio-xiaomi', ordering: 0 }),
    });
  });

  it('numbers a product without SKU after the last number given out', async () => {
    prisma.product.aggregate.mockResolvedValue({ _min: { ordering: null } });
    prisma.siteSetting.findUnique.mockResolvedValue({ settingKey: 'sku_ultimo', settingValue: '20' });
    await service.create({ name: 'Cabo', priceTo: 10, sku: '  ' });
    expect(prisma.product.create).toHaveBeenCalledWith({ data: expect.objectContaining({ sku: '021' }) });
    expect(prisma.siteSetting.upsert).toHaveBeenCalledWith(expect.objectContaining({ update: { settingValue: '21' } }));
  });

  it('never changes the order on a normal update and does not NULL required columns', async () => {
    prisma.product.findUnique.mockResolvedValue({ id: 1, name: 'Antigo', sku: '007' });
    await service.update(1, { ordering: 7, priceTo: null as unknown as number, subtitle: null });
    expect(prisma.product.update).toHaveBeenCalledWith({ where: { id: 1 }, data: { subtitle: null } });
  });

  it('saves a drag-and-drop order as 1..n', async () => {
    prisma.product.findMany.mockResolvedValue([{ id: 1 }, { id: 2 }, { id: 3 }]);
    await expect(service.reorder([3, 1, 2])).resolves.toEqual({ ok: true });
    expect(prisma.product.update.mock.calls.map((c) => c[0])).toEqual([
      { where: { id: 3 }, data: { ordering: 1 } },
      { where: { id: 1 }, data: { ordering: 2 } },
      { where: { id: 2 }, data: { ordering: 3 } },
    ]);
  });

  it('refuses a stale list (a product was added or removed meanwhile)', async () => {
    prisma.product.findMany.mockResolvedValue([{ id: 1 }, { id: 2 }, { id: 3 }]);
    await expect(service.reorder([2, 1])).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('swaps the old cover into the gallery when choosing a new cover', async () => {
    prisma.product.findUnique.mockResolvedValue({ id: 1, mainImage: '/uploads/products/old.jpg' });
    prisma.productImage.findFirst.mockResolvedValue({ id: 5, productId: 1, image: '/uploads/products/new.jpg' });
    await service.setCover(1, 5);
    expect(prisma.product.update).toHaveBeenCalledWith({ where: { id: 1 }, data: { mainImage: '/uploads/products/new.jpg' } });
    expect(prisma.productImage.update).toHaveBeenCalledWith({ where: { id: 5 }, data: { image: '/uploads/products/old.jpg' } });
  });

  it('refuses to use another product’s photo as cover', async () => {
    prisma.product.findUnique.mockResolvedValue({ id: 1, mainImage: null });
    prisma.productImage.findFirst.mockResolvedValue(null);
    await expect(service.setCover(1, 99)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('appends new gallery photos after the last one, even after deletions', async () => {
    prisma.product.findUnique.mockResolvedValue({ id: 1 });
    prisma.productImage.aggregate.mockResolvedValue({ _max: { ordering: 4 } });
    await service.addImage(1, '/uploads/products/x.jpg');
    expect(prisma.productImage.create).toHaveBeenCalledWith({
      data: { productId: 1, image: '/uploads/products/x.jpg', ordering: 5 },
    });
  });
});
