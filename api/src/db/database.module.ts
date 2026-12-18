import { Module } from '@nestjs/common';
import { createDatabase } from './database.js';

/** The database `DrizzleModule` registers. Tests override it with PGlite. */
export const DATABASE = Symbol('DATABASE');

@Module({
  providers: [{ provide: DATABASE, useFactory: createDatabase }],
  exports: [DATABASE],
})
export class DatabaseModule {}
