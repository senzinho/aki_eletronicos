import { Test } from '@nestjs/testing';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { hash } from 'bcryptjs';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/configure-app.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import testAdmin from './test-admin.json' with { type: 'json' };

export function assertTestDatabase() {
  const url = process.env.DATABASE_URL ?? '';
  if (!/_test(\?|$)/.test(url)) {
    throw new Error(`Os testes e2e só rodam num banco terminado em _test (recebido: ${url.replace(/:[^:@/]+@/, ':***@')}).`);
  }
}

export async function createTestApp() {
  assertTestDatabase();
  const moduleFixture = await Test.createTestingModule({ imports: [AppModule] }).compile();
  const app = moduleFixture.createNestApplication<NestExpressApplication>();
  configureApp(app);
  await app.init();
  return app;
}

/** Makes sure the test-only admin exists, logs in and returns the session cookie. */
export async function loginAsTestAdmin(app: NestExpressApplication): Promise<string> {
  const prisma = app.get(PrismaService);
  const passwordHash = await hash(testAdmin.password, 10);
  await prisma.admin.upsert({
    where: { username: testAdmin.username },
    update: { passwordHash, isActive: true },
    create: { username: testAdmin.username, name: 'QA', email: 'qa@teste.local', passwordHash },
  });
  const res = await request(app.getHttpServer())
    .post('/auth/login')
    .send({ username: testAdmin.username, password: testAdmin.password })
    .expect(200);
  return String(res.headers['set-cookie']?.[0]).split(';')[0];
}
