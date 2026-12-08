import type { NestExpressApplication } from '@nestjs/platform-express';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import request from 'supertest';
import { createTestApp } from './helpers.js';

describe('Uploaded files (e2e)', () => {
  let app: NestExpressApplication;
  const dir = join(process.cwd(), 'uploads', 'e2e-cache');
  const random = '0123456789abcdef0123456789abcdef.webp';
  const fixed = 'favicon-rounded.png';

  beforeAll(async () => {
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, random), 'x');
    writeFileSync(join(dir, fixed), 'x');
    app = await createTestApp();
  });

  afterAll(async () => {
    await app.close();
    rmSync(dir, { recursive: true, force: true });
  });

  it('lets browsers keep an upload with a random name for a year', () => {
    return request(app.getHttpServer())
      .get(`/uploads/e2e-cache/${random}`)
      .expect(200)
      .expect('Cache-Control', 'public, max-age=31536000, immutable');
  });

  it('keeps asking again for a file with a fixed name, which someone may replace', () => {
    return request(app.getHttpServer())
      .get(`/uploads/e2e-cache/${fixed}`)
      .expect(200)
      .expect('Cache-Control', 'public, max-age=0');
  });
});
