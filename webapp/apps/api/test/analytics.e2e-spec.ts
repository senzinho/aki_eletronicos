import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createTestApp, loginAsTestAdmin } from './helpers.js';

const BROWSER = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36';

describe('Analytics (e2e)', () => {
  let app: NestExpressApplication;
  let cookie: string;

  const track = (body: object, headers: Record<string, string> = {}) =>
    request(app.getHttpServer())
      .post('/analytics/track')
      .set({ 'user-agent': BROWSER, ...headers })
      .send(body);
  const summary = async (days = 7) =>
    (await request(app.getHttpServer()).get(`/analytics/summary?days=${days}`).set('Cookie', cookie).expect(200)).body;

  beforeAll(async () => {
    app = await createTestApp(); // refuses to run outside a *_test database
    cookie = await loginAsTestAdmin(app);
    await app.get(PrismaService).analyticsEvent.deleteMany({});
  });

  afterAll(async () => {
    await app.get(PrismaService).analyticsEvent.deleteMany({});
    await app.close();
  });

  it('requires a session to read the numbers', async () => {
    await request(app.getHttpServer()).get('/analytics/summary').expect(401);
  });

  it('counts customer page views per page', async () => {
    for (const page of ['/', '/', '/reparos/', '/produto/iphone-15-128gb']) {
      await track({ eventType: 'page_view', page }).expect(200);
    }
    await track({ eventType: 'whatsapp_click' }).expect(200);

    const s = await summary();
    expect(s.total).toBe(4);
    expect(s.whatsapp).toBe(1);
    expect(s.pages.map((p: { label: string; views: number }) => [p.label, p.views])).toEqual([
      ['Início', 2],
      ['Assistência técnica', 1],
      ['Produto: iPhone 15 128GB', 1],
    ]);
    expect(s.daily).toHaveLength(7);
    expect(s.daily.at(-1).views).toBe(4);
    expect(s.trackingSince).toBe(s.to);
  });

  it('ignores robots, the logged-in owner and the admin pages', async () => {
    const before = (await summary()).total;
    await track({ eventType: 'page_view', page: '/' }, { 'user-agent': 'Googlebot/2.1' }).expect(200);
    await track({ eventType: 'page_view', page: '/' }, { Cookie: cookie }).expect(200);
    await track({ eventType: 'page_view', page: '/admin/produtos' }).expect(200);
    await track({ eventType: 'page_view' }).expect(200);
    expect((await summary()).total).toBe(before);
  });

  it('never stores query strings and rejects unknown periods', async () => {
    await track({ eventType: 'page_view', page: '/produtos?search=joao@x.com' }).expect(400);
    await request(app.getHttpServer()).get('/analytics/summary?days=15').set('Cookie', cookie).expect(400);
  });

  it('compares with the previous period', async () => {
    const prisma = app.get(PrismaService);
    const tenDaysAgo = new Date(Date.now() - 10 * 24 * 3_600_000);
    await prisma.analyticsEvent.create({ data: { eventType: 'page_view', page: '/', createdAt: tenDaysAgo } });
    const s = await summary(7);
    expect(s.previousTotal).toBe(1);
    expect(s.pages.find((p: { path: string }) => p.path === '/').previous).toBe(1);
    expect((await summary(30)).total).toBe(s.total + 1);
  });
});
