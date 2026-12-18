import { NestFactory } from '@nestjs/core';
import { AppModule, ObserveInstrument } from './app.module.js';
import { webOrigins } from './auth/auth.controller.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    instrument: ObserveInstrument,
  });
  // The web app runs on another origin (port 3000 in development).
  app.enableCors({ origin: webOrigins() });
  // On Vercel the site and this API share an address, and the API is the
  // part under /api. The path arrives whole, so the routes carry the prefix.
  app.setGlobalPrefix('api');
  await app.listen(process.env.PORT ?? 3001);
}
await bootstrap();
