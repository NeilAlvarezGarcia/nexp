import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule, ObserveInstrument } from './app.module.js';
import { webOrigins } from './auth/auth.controller.js';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    instrument: ObserveInstrument,
  });
  // A device sends all of a user's data when it syncs: more than the 100 kB
  // default, and under the 4.5 MB a Vercel function accepts.
  app.useBodyParser('json', { limit: '4mb' });
  // The web app runs on another origin (port 3000 in development).
  app.enableCors({ origin: webOrigins() });
  // On Vercel the site and this API share an address, and the API is the
  // part under /api. The path arrives whole, so the routes carry the prefix.
  app.setGlobalPrefix('api');
  await app.listen(process.env.PORT ?? 3001);
}
// Not awaited: Vercel loads this file and only then lets the server start
// listening, so a top-level await here would wait on itself.
void bootstrap();
