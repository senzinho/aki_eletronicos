import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { createTestApp } from './helpers.js';

describe('Health (e2e)', () => {
  let app: NestExpressApplication;

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET / reports the service is up', () => {
    return request(app.getHttpServer()).get('/').expect(200).expect({ status: 'ok', service: 'aki-eletronicos-api' });
  });
});
