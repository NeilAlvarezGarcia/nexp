import { sql } from 'drizzle-orm';
import {
  index,
  integer,
  sqliteTable,
  text,
  uniqueIndex,
} from 'drizzle-orm/sqlite-core';

// Amounts and budgets are whole units (1000, not 1000.00): plain integers.

export const periods = sqliteTable(
  'periods',
  {
    id: integer().primaryKey({ autoIncrement: true }),
    name: text().notNull(),
    budget: integer().notNull(),
    status: text({ enum: ['open', 'closed'] })
      .notNull()
      .default('open'),
    openedAt: integer('opened_at', { mode: 'timestamp_ms' })
      .notNull()
      .default(sql`(unixepoch() * 1000)`),
    closedAt: integer('closed_at', { mode: 'timestamp_ms' }),
  },
  (t) => [
    // At most one open period: the database enforces it.
    uniqueIndex('periods_one_open_idx')
      .on(t.status)
      .where(sql`status = 'open'`),
  ],
);

export const categories = sqliteTable('categories', {
  id: integer().primaryKey({ autoIncrement: true }),
  name: text().notNull().unique(),
});

export const subcategories = sqliteTable(
  'subcategories',
  {
    id: integer().primaryKey({ autoIncrement: true }),
    categoryId: integer('category_id')
      .notNull()
      .references(() => categories.id, { onDelete: 'cascade' }),
    name: text().notNull(),
  },
  (t) => [
    uniqueIndex('subcategories_category_name_idx').on(t.categoryId, t.name),
  ],
);

export const expenses = sqliteTable(
  'expenses',
  {
    id: integer().primaryKey({ autoIncrement: true }),
    periodId: integer('period_id')
      .notNull()
      .references(() => periods.id, { onDelete: 'cascade' }),
    // No cascade: a subcategory that has expenses can't be deleted.
    subcategoryId: integer('subcategory_id')
      .notNull()
      .references(() => subcategories.id),
    title: text().notNull(),
    amount: integer().notNull(),
    createdAt: integer('created_at', { mode: 'timestamp_ms' })
      .notNull()
      .default(sql`(unixepoch() * 1000)`),
  },
  (t) => [
    index('expenses_period_id_idx').on(t.periodId, t.id),
    index('expenses_subcategory_id_idx').on(t.subcategoryId),
  ],
);
