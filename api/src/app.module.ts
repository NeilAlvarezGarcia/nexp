import { Module, StandardSchemaValidationPipe } from '@nestjs/common';
import { APP_PIPE } from '@nestjs/core';
import { DrizzleModule } from '@nestjs/drizzle';
import { createObserveModule } from '@nestjs/observe';
import { AppController } from './app.controller.js';
import { AuthModule } from './auth/auth.module.js';
import { CategoriesModule } from './categories/categories.module.js';
import type { Database } from './db/database.js';
import { DATABASE, DatabaseModule } from './db/database.module.js';
import { ExpensesModule } from './expenses/expenses.module.js';
import { PeriodsModule } from './periods/periods.module.js';
import { SyncModule } from './sync/sync.module.js';

export const { ObserveModule, ObserveInstrument } = createObserveModule();

@Module({
  imports: [
    // Distributed tracing, auto-correlated logs, request/job metrics, error
    // telemetry, alarms, and more — out of the box. Sign up at https://observe.nestjs.com,
    // then run `npx @nestjs/observe link` to write your key pair into .env.
    ObserveModule.forRoot({
      appKey: process.env.OBSERVE_APP_KEY ?? 'YOUR_APP_KEY',
      appSecret: process.env.OBSERVE_APP_SECRET ?? 'YOUR_APP_SECRET',
      serviceId: 'api',
    }),
    DrizzleModule.forRootAsync({
      imports: [DatabaseModule],
      inject: [DATABASE],
      useFactory: (db: Database) => ({ db }),
    }),
    AuthModule,
    PeriodsModule,
    CategoriesModule,
    ExpensesModule,
    SyncModule,
  ],
  controllers: [AppController],
  providers: [{ provide: APP_PIPE, useClass: StandardSchemaValidationPipe }],
})
export class AppModule {}
