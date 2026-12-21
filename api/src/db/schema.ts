import { sql } from 'drizzle-orm';
import {
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

// Amounts and budgets are whole units (1000, not 1000.00): plain integers.
//
// `user_id` is the id of a Supabase Auth user (`auth.users.id`). Periods and
// categories carry it; subcategories and expenses belong to a user through
// their category and their period.
//
// Row level security is on for every table and no policy opens it: Supabase's
// Data API (the anon and authenticated roles) can't read or write them. Only
// this API does, connected as the database's owner.

const id = () => integer().primaryKey().generatedAlwaysAsIdentity();
const moment = (name: string) => timestamp(name, { withTimezone: true });

export const periods = pgTable.withRLS(
  'periods',
  {
    id: id(),
    userId: uuid('user_id').notNull(),
    name: text().notNull(),
    budget: integer().notNull(),
    status: text({ enum: ['open', 'closed'] })
      .notNull()
      .default('open'),
    openedAt: moment('opened_at').notNull().defaultNow(),
    closedAt: moment('closed_at'),
  },
  (t) => [
    index('periods_user_id_idx').on(t.userId, t.id),
    // At most one open period per user: the database enforces it.
    uniqueIndex('periods_one_open_idx')
      .on(t.userId)
      .where(sql`status = 'open'`),
  ],
);

export const categories = pgTable.withRLS(
  'categories',
  {
    id: id(),
    userId: uuid('user_id').notNull(),
    name: text().notNull(),
  },
  (t) => [uniqueIndex('categories_user_name_idx').on(t.userId, t.name)],
);

export const subcategories = pgTable.withRLS(
  'subcategories',
  {
    id: id(),
    categoryId: integer('category_id')
      .notNull()
      .references(() => categories.id, { onDelete: 'cascade' }),
    name: text().notNull(),
  },
  (t) => [
    uniqueIndex('subcategories_category_name_idx').on(t.categoryId, t.name),
  ],
);

export const expenses = pgTable.withRLS(
  'expenses',
  {
    id: id(),
    periodId: integer('period_id')
      .notNull()
      .references(() => periods.id, { onDelete: 'cascade' }),
    // No cascade: a subcategory that has expenses can't be deleted.
    subcategoryId: integer('subcategory_id')
      .notNull()
      .references(() => subcategories.id),
    title: text().notNull(),
    amount: integer().notNull(),
    createdAt: moment('created_at').notNull().defaultNow(),
  },
  (t) => [
    index('expenses_period_id_idx').on(t.periodId, t.id),
    index('expenses_subcategory_id_idx').on(t.subcategoryId),
  ],
);

// What the web app keeps on a device, saved whole so that a user's devices
// can sync. The app works offline: it merges this with its own copy and sends
// the result back. `version` grows with every save, and a save names the
// version it was merged from, so two devices can't overwrite each other.
export const userData = pgTable.withRLS('user_data', {
  userId: uuid('user_id').primaryKey(),
  data: jsonb().notNull(),
  version: integer().notNull().default(1),
  updatedAt: moment('updated_at').notNull().defaultNow(),
});
