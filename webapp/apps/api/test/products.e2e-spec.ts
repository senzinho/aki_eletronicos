import { existsSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createTestApp, loginAsTestAdmin } from './helpers.js';

// 1×1 transparent PNG
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64',
);

describe('Products (e2e)', () => {
  let app: NestExpressApplication;
  let cookie: string;
  const createdIds: number[] = [];
  const uploaded = new Set<string>();

  const api = () => request(app.getHttpServer());
  const authed = {
    get: (url: string) => api().get(url).set('Cookie', cookie),
    post: (url: string) => api().post(url).set('Cookie', cookie),
    patch: (url: string) => api().patch(url).set('Cookie', cookie),
    put: (url: string) => api().put(url).set('Cookie', cookie),
    delete: (url: string) => api().delete(url).set('Cookie', cookie),
  };

  async function createProduct(body: Record<string, unknown>) {
    const res = await authed.post('/products').send({ priceTo: 10, ...body }).expect(201);
    createdIds.push(res.body.id);
    return res.body as { id: number; slug: string; ordering: number };
  }
  const adminIds = async () => ((await authed.get('/products/admin').expect(200)).body as { id: number }[]).map((p) => p.id);
  const detail = async (id: number) => {
    const p = (await authed.get(`/products/admin/${id}`).expect(200)).body;
    for (const path of [p.mainImage, ...p.images.map((i: { image: string }) => i.image)]) if (path) uploaded.add(path);
    return p as { mainImage: string | null; images: { id: number; image: string; ordering: number }[]; [k: string]: unknown };
  };

  beforeAll(async () => {
    app = await createTestApp();
    cookie = await loginAsTestAdmin(app);
  });

  afterAll(async () => {
    await app.get(PrismaService).product.deleteMany({ where: { id: { in: createdIds } } });
    for (const path of uploaded) {
      const file = join(process.cwd(), path);
      if (existsSync(file)) unlinkSync(file);
    }
    await app.close();
  });

  it('requires a session for every write', async () => {
    await api().post('/products').send({ name: 'x', priceTo: 1 }).expect(401);
    await api().put('/products/order').send({ ids: [1] }).expect(401);
    await api().put('/products/1/images/order').send({ ids: [1] }).expect(401);
    await api().post('/products/1/images/1/cover').expect(401);
    await api().delete('/products/1/main-image').expect(401);
  });

  describe('SKU', () => {
    const skuOf = async (id: number) => (await detail(id)).sku as string;

    it('is sequential, keeps a typed one and never reuses a number', async () => {
      const first = await createProduct({ name: 'Sku um' });
      const second = await createProduct({ name: 'Sku dois', sku: '' });
      expect(await skuOf(first.id)).toMatch(/^\d{3,}$/);
      expect(Number(await skuOf(second.id))).toBe(Number(await skuOf(first.id)) + 1);

      const last = Number(await skuOf(second.id));
      await authed.delete(`/products/${second.id}`).expect(200);
      const third = await createProduct({ name: 'Sku três' });
      expect(Number(await skuOf(third.id))).toBe(last + 1);

      await authed.patch(`/products/${third.id}`).send({ sku: ' IPH-15 ' }).expect(200);
      await authed.patch(`/products/${third.id}`).send({ sku: null, name: 'Sku três editado' }).expect(200);
      expect(await skuOf(third.id)).toBe('IPH-15');
    });

    it('refuses a SKU already in use and hides it from the storefront', async () => {
      const p = await createProduct({ name: 'Dono do código', sku: 'UNICO-1' });
      const res = await authed.post('/products').send({ name: 'x', priceTo: 1, sku: 'UNICO-1' }).expect(400);
      expect(res.body.message).toBe('SKU “UNICO-1” já é usado por “Dono do código”.');
      const page = (await api().get(`/products/${p.slug}`).expect(200)).body;
      expect(page.product).not.toHaveProperty('sku');
    });
  });

  describe('estoque', () => {
    it('is saved, shown to the admin only and can be cleared', async () => {
      const p = await createProduct({ name: 'Com estoque', stock: 0 });
      expect((await detail(p.id)).stock).toBe(0);
      await authed.patch(`/products/${p.id}`).send({ stock: 34 }).expect(200);
      expect((await detail(p.id)).stock).toBe(34);

      const page = (await api().get(`/products/${p.slug}`).expect(200)).body;
      const listing = (await api().get('/products?pageSize=48').expect(200)).body.items;
      for (const product of [page.product, ...page.related, ...listing]) expect(product).not.toHaveProperty('stock');

      await authed.patch(`/products/${p.id}`).send({ stock: null }).expect(200);
      expect((await detail(p.id)).stock).toBeNull();
    });

    it('rejects negative and broken quantities', async () => {
      await authed.post('/products').send({ name: 'x', priceTo: 1, stock: -1 }).expect(400);
      await authed.post('/products').send({ name: 'x', priceTo: 1, stock: 1.5 }).expect(400);
    });
  });

  describe('cadastro (regressão do bug de produção)', () => {
    it('explains in Portuguese why a long subtitle is rejected', async () => {
      const res = await authed.post('/products').send({ name: 'Relógio', priceTo: 1, subtitle: 'x'.repeat(230) }).expect(400);
      expect(res.body.message).toEqual(['Subtítulo: use no máximo 200 caracteres.']);
    });

    it('reports every problem at once', async () => {
      const res = await authed
        .post('/products')
        .send({ name: '', priceTo: 1, seoDescription: 'x'.repeat(300), badge: 'x'.repeat(50) })
        .expect(400);
      expect(res.body.message).toEqual(
        expect.arrayContaining([
          'Nome: campo obrigatório.',
          'Selo: use no máximo 40 caracteres.',
          'Descrição SEO: use no máximo 255 caracteres.',
        ]),
      );
    });

    it('creates a product with every field filled to its limit', async () => {
      const p = await createProduct({
        name: 'N'.repeat(160),
        subtitle: 'S'.repeat(200),
        description: 'D'.repeat(5000),
        priceFrom: 1999.9,
        priceTo: 1599.99,
        pricePix: 1499,
        installmentMax: 18,
        installmentNote: 'I'.repeat(160),
        badge: 'B'.repeat(40),
        seoTitle: 'T'.repeat(180),
        seoDescription: 'E'.repeat(255),
        isFeatured: true,
        status: 'draft',
      });
      expect(p.slug.length).toBeLessThanOrEqual(180);
    });

    it('gives a clear error for a brand that no longer exists', async () => {
      const res = await authed.post('/products').send({ name: 'Sem marca', priceTo: 1, brandId: 999999 }).expect(400);
      expect(res.body.message).toBe('Marca ou categoria não encontrada. Recarregue a página.');
    });

    it('keeps slugs unique and never empty', async () => {
      const a = await createProduct({ name: 'Fone Bluetooth' });
      const b = await createProduct({ name: 'Fone Bluetooth' });
      const c = await createProduct({ name: '🔥🔥' });
      expect(a.slug).toBe('fone-bluetooth');
      expect(b.slug).toBe('fone-bluetooth-2');
      expect(c.slug).toMatch(/^produto(-\d+)?$/);
    });
  });

  describe('edição (segunda tela)', () => {
    it('clears optional fields sent as null and ignores ordering', async () => {
      const p = await createProduct({ name: 'Caixa de som', subtitle: 'com bateria', priceFrom: 20, badge: 'Novo' });
      await authed.patch(`/products/${p.id}`).send({ subtitle: null, priceFrom: null, badge: null, ordering: 999 }).expect(200);
      const after = await detail(p.id);
      expect(after.subtitle).toBeNull();
      expect(after.priceFrom).toBeNull();
      expect(after.badge).toBeNull();
      expect(after.ordering).toBe(p.ordering);
    });

    it('explains why a long SEO description is rejected on save', async () => {
      const p = await createProduct({ name: 'Mouse' });
      const res = await authed.patch(`/products/${p.id}`).send({ seoDescription: 'x'.repeat(256) }).expect(400);
      expect(res.body.message).toEqual(['Descrição SEO: use no máximo 255 caracteres.']);
    });
  });

  describe('seminovos', () => {
    const slugs = async (url: string) => (await api().get(url).expect(200)).body.items.map((p: { slug: string }) => p.slug) as string[];

    it('lists tagged items only on the pre-owned listing', async () => {
      const used = await createProduct({ name: 'Aparelho usado xyz', isSeminovo: true, isFeatured: true, priceFrom: 20 });
      const fresh = await createProduct({ name: 'Aparelho novo xyz' });

      for (const url of ['/products?search=xyz', '/products?search=xyz&seminovo=false']) {
        expect(await slugs(url)).toEqual([fresh.slug]);
      }
      for (const url of ['/products?featured=true&pageSize=48', '/products?onSale=true&pageSize=48']) {
        expect(await slugs(url)).not.toContain(used.slug);
      }
      expect(await slugs('/products?search=xyz&seminovo=true')).toEqual([used.slug]);
    });

    it('only suggests pre-owned items next to a pre-owned one, and only new next to new', async () => {
      const brand = await app.get(PrismaService).brand.findFirstOrThrow();
      const used = await createProduct({ name: 'Usado A', isSeminovo: true, brandId: brand.id });
      const otherUsed = await createProduct({ name: 'Usado B', isSeminovo: true });
      const fresh = await createProduct({ name: 'Novo C', brandId: brand.id });

      const related = async (slug: string) => (await api().get(`/products/${slug}`).expect(200)).body.related as { slug: string; isSeminovo: boolean }[];
      const nextToUsed = await related(used.slug);
      expect(nextToUsed.map((p) => p.slug)).toContain(otherUsed.slug);
      expect(nextToUsed.every((p) => p.isSeminovo)).toBe(true);
      expect((await related(fresh.slug)).every((p) => !p.isSeminovo)).toBe(true);
    });

    it('moves an item back to the catalogue when the tag is removed', async () => {
      const p = await createProduct({ name: 'Volta ao catalogo qwv', isSeminovo: true });
      await authed.patch(`/products/${p.id}`).send({ isSeminovo: false }).expect(200);
      expect(await slugs('/products?search=qwv')).toEqual([p.slug]);
      expect(await slugs('/products?search=qwv&seminovo=true')).toEqual([]);
    });
  });

  describe('ordem por arrastar', () => {
    it('puts each new product at the top of the list', async () => {
      const first = await createProduct({ name: 'Primeiro' });
      const second = await createProduct({ name: 'Segundo' });
      expect((await adminIds()).slice(0, 2)).toEqual([second.id, first.id]);
    });

    it('saves the dragged order and the storefront follows it', async () => {
      const original = await adminIds();
      const reversed = [...original].reverse();
      await authed.put('/products/order').send({ ids: reversed }).expect(200);
      expect(await adminIds()).toEqual(reversed);

      const shop = await api().get('/products?pageSize=48').expect(200);
      const published = shop.body.items.map((p: { id: number }) => p.id);
      expect(published.length).toBeGreaterThan(1);
      expect(published).toEqual(reversed.filter((id) => published.includes(id)));

      await authed.put('/products/order').send({ ids: original }).expect(200);
    });

    it('refuses stale or repeated lists without changing anything', async () => {
      const before = await adminIds();
      await authed.put('/products/order').send({ ids: before.slice(1) }).expect(409);
      await authed.put('/products/order').send({ ids: [...before.slice(1), before[1]] }).expect(400);
      expect(await adminIds()).toEqual(before);
    });
  });

  describe('fotos', () => {
    let id: number;
    const upload = (url: string) => authed.post(url).attach('file', PNG, { filename: 'foto.png', contentType: 'image/png' });

    beforeAll(async () => {
      id = (await createProduct({ name: 'Smartwatch' })).id;
      await upload(`/products/${id}/main-image`).expect(201);
      for (let i = 0; i < 3; i++) await upload(`/products/${id}/images`).expect(201);
    });

    it('serves the uploaded file', async () => {
      const p = await detail(id);
      await api().get(p.mainImage!).expect(200).expect('content-type', 'image/png');
    });

    it('reorders the gallery', async () => {
      const ids = (await detail(id)).images.map((i) => i.id);
      const next = [ids[2], ids[0], ids[1]];
      await authed.put(`/products/${id}/images/order`).send({ ids: next }).expect(200);
      expect((await detail(id)).images.map((i) => i.id)).toEqual(next);
      await authed.put(`/products/${id}/images/order`).send({ ids: next.slice(1) }).expect(409);
    });

    it('swaps a gallery photo with the cover', async () => {
      const before = await detail(id);
      const chosen = before.images[1];
      await authed.post(`/products/${id}/images/${chosen.id}/cover`).expect(201);
      const after = await detail(id);
      expect(after.mainImage).toBe(chosen.image);
      expect(after.images[1].image).toBe(before.mainImage);
      expect(after.images).toHaveLength(3);
    });

    it('promotes the first gallery photo when the cover is removed', async () => {
      const before = await detail(id);
      await authed.delete(`/products/${id}/main-image`).expect(200);
      const after = await detail(id);
      expect(after.mainImage).toBe(before.images[0].image);
      expect(after.images).toHaveLength(2);
    });

    it('rejects non-images and files above 5 MB', async () => {
      const bad = await authed
        .post(`/products/${id}/images`)
        .attach('file', Buffer.from('oi'), { filename: 'nota.txt', contentType: 'text/plain' })
        .expect(400);
      expect(bad.body.message).toBe('Imagem inválida. Envie JPG, PNG ou WebP de até 5MB.');
      await authed
        .post(`/products/${id}/images`)
        .attach('file', Buffer.concat([PNG, Buffer.alloc(5 * 1024 * 1024)]), { filename: 'grande.png', contentType: 'image/png' })
        .expect(413);
    });
  });

  describe('variantes', () => {
    it('adds, toggles, validates and removes', async () => {
      const p = await createProduct({ name: 'Celular' });
      const v = await authed.post(`/products/${p.id}/variants`).send({ color: 'Preto', storage: '128GB', priceOverride: 999.9 }).expect(201);
      await authed.patch(`/products/variants/${v.body.id}`).send({ isAvailable: false }).expect(200);
      const res = await authed.post(`/products/${p.id}/variants`).send({ color: 'x'.repeat(61) }).expect(400);
      expect(res.body.message).toEqual(['Cor: use no máximo 60 caracteres.']);
      await authed.delete(`/products/variants/${v.body.id}`).expect(200);
    });
  });

  it('deletes a product and answers 404 afterwards', async () => {
    const p = await createProduct({ name: 'Para excluir' });
    await authed.delete(`/products/${p.id}`).expect(200);
    await authed.get(`/products/admin/${p.id}`).expect(404);
  });
});
