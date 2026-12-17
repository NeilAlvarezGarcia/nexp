import { sql } from 'drizzle-orm';
import { drizzle, type LibSQLDatabase } from 'drizzle-orm/libsql';
import { migrate } from 'drizzle-orm/libsql/migrator';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

export type Database = LibSQLDatabase;

/** A local SQLite file by default; a `libsql://` URL (Turso) when deployed. */
export function databaseConnection() {
  return {
    url: process.env.DATABASE_URL ?? 'file:data/app.db',
    authToken: process.env.DATABASE_AUTH_TOKEN,
  };
}

export async function createDatabase(): Promise<Database> {
  const connection = databaseConnection();
  const isFile = connection.url.startsWith('file:');
  if (isFile) {
    mkdirSync(dirname(connection.url.slice('file:'.length)), {
      recursive: true,
    });
  }
  const db = drizzle({ connection });
  // SQLite enforces foreign keys only with this.
  await db.run(sql`PRAGMA foreign_keys = ON`);
  // A file database is migrated at startup. A hosted one is migrated as a
  // release step (`npm run db:migrate`), not on every serverless cold start.
  if (isFile) {
    await migrate(db, { migrationsFolder: './drizzle' });
  }
  return db;
}
