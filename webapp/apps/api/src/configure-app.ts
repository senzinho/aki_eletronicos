import { ValidationPipe } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { join } from 'node:path';
import cookieParser from 'cookie-parser';

/** Everything main.ts sets up on the app, shared with the e2e tests so they match production. */
export function configureApp(app: NestExpressApplication) {
  app.use(cookieParser());
  app.useStaticAssets(join(process.cwd(), 'uploads'), {
    prefix: '/uploads/',
    // An upload gets a random name and is never overwritten (see upload.util), so browsers and the site's image
    // optimizer may keep it for a year. A few old files have fixed names and could be replaced: no long cache there.
    setHeaders: (res, path) => {
      if (/[\\/][0-9a-f]{32}\.[a-z0-9]+$/.test(path)) res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    },
  });
  app.enableCors({
    origin: process.env.WEB_ORIGIN ?? 'http://localhost:3002',
    credentials: true,
  });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
    }),
  );
}
