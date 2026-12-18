import type { PgAsyncDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';

/** Any Postgres driver: postgres.js against Supabase, PGlite in the tests. */
export type Database = PgAsyncDatabase<PgQueryResultHKT>;

/**
 * Connects to the Supabase Postgres database in `DATABASE_URL`. The schema is
 * migrated as a release step (`npm run db:migrate`), never at startup.
 */
export function createDatabase(): Database {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error(
      'DATABASE_URL is not set. Copy .env.example to .env and fill in the Supabase connection string.',
    );
  }
  // Supabase's transaction pooler (port 6543) doesn't keep prepared statements.
  return drizzle({ client: postgres(url, { prepare: false }) });
}
