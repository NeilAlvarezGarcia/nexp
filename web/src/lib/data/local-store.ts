import { COLOR_KEYS, type CategoryColor } from "./colors";
import { toDay } from "../format";
import { currentTranslations } from "../i18n";
import { canClose, closableFrom } from "../periods";
import { readDb, writeDb } from "./local-db";
import {
  openedKey,
  type CategoryRow,
  type Db,
  type ExpenseRow,
  type PeriodRow,
  type SubcategoryRow,
} from "./merge";
import { StoreError, type DataStore } from "./store";
import type { CategorySpent, Expense, Period, SubcategorySpent } from "./types";

// A DataStore kept in this browser, so the app works offline. With sign-in,
// `./sync.ts` keeps it in step with the account's copy on the server: for
// that, every row carries when it last changed, and a deleted one leaves its
// id behind.

/** The error messages, in the language the page is in. */
const errors = () => currentTranslations().errors;

const read = (): Db => readDb();
const write = (db: Db): void => writeDb(db);

/**
 * An id no other device will give out: two can create rows while apart.
 * Random, so it says nothing about order.
 */
function newId(): number {
  return 1_000_000 + Math.floor(Math.random() * 9_000_000_000_000_000);
}

/** Marks a row as changed now: the later change wins when devices sync. */
function touch<T extends object>(row: T): T & { updatedAt: number } {
  return Object.assign(row, { updatedAt: Date.now() });
}

/** Remembers that these rows were deleted, so no device brings them back. */
function bury(db: Db, ...ids: number[]): void {
  const now = Date.now();
  db.deleted ??= {};
  for (const id of ids) db.deleted[id] = now;
}

function fail(message: string): never {
  throw new StoreError(message);
}

function cleanName(name: string): string {
  const clean = name.trim();
  if (!clean) fail(errors().enterName);
  return clean;
}

function wholeAmount(value: number, what: "budget" | "amount", min: number): number {
  if (!Number.isInteger(value) || value < min) fail(errors()[`${what}Whole`]);
  return value;
}

const sameName = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name);
const sum = (rows: { amount: number }[]) => rows.reduce((total, row) => total + row.amount, 0);

/** The one opened last. */
function isNewest(db: Db, row: PeriodRow): boolean {
  return db.periods.every((p) => openedKey(p) <= openedKey(row));
}

function withSpent(db: Db, row: PeriodRow): Period {
  return {
    ...row,
    spent: sum(db.expenses.filter((e) => e.periodId === row.id)),
    canReopen:
      row.status === "closed" &&
      isNewest(db, row) &&
      !db.periods.some((p) => p.status === "open"),
  };
}

function findPeriod(db: Db, id: number): PeriodRow {
  return db.periods.find((p) => p.id === id) ?? fail(errors().monthNotFound);
}

function toExpense(db: Db, row: ExpenseRow): Expense {
  const subcategory = db.subcategories.find((s) => s.id === row.subcategoryId)!;
  const category = db.categories.find((c) => c.id === subcategory.categoryId)!;
  return {
    id: row.id,
    periodId: row.periodId,
    title: row.title,
    amount: row.amount,
    date: dateOf(row),
    createdAt: row.createdAt,
    subcategory: { id: subcategory.id, name: subcategory.name },
    category: { id: category.id, name: category.name },
  };
}

/** A category saved before colors existed gets one by its position. */
function colorOf(db: Db, category: CategoryRow): CategoryColor {
  return category.color ?? COLOR_KEYS[db.categories.indexOf(category) % COLOR_KEYS.length];
}

/** A subcategory saved before colors existed gets one by its position in its category. */
function subcategoryColorOf(db: Db, subcategory: SubcategoryRow): CategoryColor {
  if (subcategory.color) return subcategory.color;
  const siblings = db.subcategories.filter((s) => s.categoryId === subcategory.categoryId);
  return COLOR_KEYS[siblings.indexOf(subcategory) % COLOR_KEYS.length];
}

/** A random color, from those the category's subcategories don't have while any is free. */
function randomSubcategoryColor(db: Db, categoryId: number): CategoryColor {
  const taken = db.subcategories
    .filter((s) => s.categoryId === categoryId)
    .map((s) => subcategoryColorOf(db, s));
  const free = COLOR_KEYS.filter((color) => !taken.includes(color));
  const pool = free.length > 0 ? free : COLOR_KEYS;
  return pool[Math.floor(Math.random() * pool.length)];
}

/** The color the fewest categories use, the first of them in palette order. */
function leastUsedColor(db: Db): CategoryColor {
  const uses = (color: CategoryColor) =>
    db.categories.filter((category) => colorOf(db, category) === color).length;
  return COLOR_KEYS.reduce((best, color) => (uses(color) < uses(best) ? color : best));
}

/** An expense saved before a date could be chosen happened the day it was entered. */
function dateOf(row: ExpenseRow): string {
  return row.date ?? toDay(new Date(row.createdAt));
}

function validDay(date: string): string {
  const [year, month, day] = date.split("-").map(Number);
  const parsed = new Date(year, month - 1, day);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || toDay(parsed) !== date) fail(errors().chooseDate);
  return date;
}

/** Where an expense sorts: by its day, then by when it was entered. Also the paging cursor. */
const sortKey = (row: ExpenseRow) =>
  `${dateOf(row)}#${row.createdAt}#${String(row.id).padStart(16, "0")}`;
const newestFirst = (a: ExpenseRow, b: ExpenseRow) => sortKey(b).localeCompare(sortKey(a));

export const localStore: DataStore = {
  async listPeriods() {
    const db = read();
    return db.periods
      .map((p) => withSpent(db, p))
      .sort((a, b) => openedKey(b).localeCompare(openedKey(a)));
  },

  async openPeriod(input) {
    const db = read();
    if (db.periods.some((p) => p.status === "open")) fail(errors().anotherOpen);
    const name = cleanName(input.name);
    if (db.periods.some((p) => sameName(p.name, name))) fail(errors().alreadyExists(currentTranslations().periodName(name)));
    const row: PeriodRow = touch({
      id: newId(),
      name,
      budget: wholeAmount(input.budget, "budget", 0),
      status: "open",
      openedAt: new Date().toISOString(),
      closedAt: null,
    });
    db.periods.push(row);
    write(db);
    return withSpent(db, row);
  },

  async updatePeriod(id, changes) {
    const db = read();
    const row = findPeriod(db, id);
    if (row.status !== "open") fail(errors().monthClosedBudget);
    if (changes.name !== undefined) {
      const name = cleanName(changes.name);
      if (db.periods.some((p) => p.id !== id && sameName(p.name, name))) {
        fail(errors().alreadyExists(currentTranslations().periodName(name)));
      }
      row.name = name;
    }
    if (changes.budget !== undefined) row.budget = wholeAmount(changes.budget, "budget", 0);
    touch(row);
    write(db);
    return withSpent(db, row);
  },

  async closePeriod(id) {
    const db = read();
    const row = findPeriod(db, id);
    if (row.status === "closed") fail(errors().alreadyClosed);
    if (!canClose(row.name)) {
      fail(errors().tooEarlyToClose(currentTranslations().day(toDay(closableFrom(row.name)!))));
    }
    row.status = "closed";
    row.closedAt = new Date().toISOString();
    touch(row);
    write(db);
    return withSpent(db, row);
  },

  async deletePeriod(id) {
    const db = read();
    findPeriod(db, id);
    bury(db, id, ...db.expenses.filter((e) => e.periodId === id).map((e) => e.id));
    db.periods = db.periods.filter((p) => p.id !== id);
    db.expenses = db.expenses.filter((e) => e.periodId !== id);
    write(db);
  },

  async reopenPeriod(id) {
    const db = read();
    const row = findPeriod(db, id);
    if (row.status === "open") fail(errors().alreadyOpen);
    if (db.periods.some((p) => p.status === "open")) fail(errors().anotherOpen);
    if (!isNewest(db, row)) fail(errors().onlyLatest);
    row.status = "open";
    row.closedAt = null;
    touch(row);
    write(db);
    return withSpent(db, row);
  },

  async getFixedBudget() {
    return read().fixedBudget ?? null;
  },

  async setFixedBudget(budget) {
    const db = read();
    db.fixedBudget = budget === null ? null : wholeAmount(budget, "budget", 0);
    db.fixedBudgetAt = Date.now();
    write(db);
  },

  async periodSummary(periodId) {
    const db = read();
    const period = withSpent(db, findPeriod(db, periodId));
    const inPeriod = db.expenses.filter((e) => e.periodId === periodId);
    const categories: CategorySpent[] = db.categories
      .map((category) => {
        const ids = db.subcategories.filter((s) => s.categoryId === category.id).map((s) => s.id);
        return {
          id: category.id,
          name: category.name,
          color: colorOf(db, category),
          budget: category.budget ?? null,
          spent: sum(inPeriod.filter((e) => ids.includes(e.subcategoryId))),
        };
      })
      .sort(byName);
    return { period, categories };
  },

  async categoryDetail(periodId, categoryId) {
    const db = read();
    const period = withSpent(db, findPeriod(db, periodId));
    const category = db.categories.find((c) => c.id === categoryId) ?? fail(errors().categoryNotFound);
    const inPeriod = db.expenses.filter((e) => e.periodId === periodId);
    const subcategories: SubcategorySpent[] = db.subcategories
      .filter((s) => s.categoryId === categoryId)
      .map((s) => ({
        id: s.id,
        name: s.name,
        color: subcategoryColorOf(db, s),
        spent: sum(inPeriod.filter((e) => e.subcategoryId === s.id)),
      }))
      .sort(byName);
    return {
      period,
      category: {
        id: category.id,
        name: category.name,
        color: colorOf(db, category),
        budget: category.budget ?? null,
        spent: subcategories.reduce((total, s) => total + s.spent, 0),
      },
      subcategories,
    };
  },

  async listExpenses(periodId, { categoryId, limit = 50, before } = {}) {
    const db = read();
    findPeriod(db, periodId);
    const inCategory = (e: ExpenseRow) =>
      categoryId === undefined ||
      db.subcategories.find((s) => s.id === e.subcategoryId)?.categoryId === categoryId;
    const rows = db.expenses
      .filter((e) => e.periodId === periodId && inCategory(e))
      .filter((e) => before === undefined || sortKey(e) < before)
      .sort(newestFirst);
    const items = rows.slice(0, limit).map((row) => toExpense(db, row));
    return { items, nextCursor: rows.length > limit ? sortKey(rows[limit - 1]) : null };
  },

  async createExpense(periodId, input) {
    const db = read();
    if (findPeriod(db, periodId).status !== "open") fail(errors().monthClosed);
    if (!db.subcategories.some((s) => s.id === input.subcategoryId)) fail(errors().chooseSubcategory);
    const title = input.title.trim();
    if (!title) fail(errors().enterTitle);
    const row: ExpenseRow = touch({
      id: newId(),
      periodId,
      subcategoryId: input.subcategoryId,
      title,
      amount: wholeAmount(input.amount, "amount", 1),
      date: validDay(input.date),
      createdAt: new Date().toISOString(),
    });
    db.expenses.push(row);
    write(db);
    return toExpense(db, row);
  },

  async updateExpense(id, input) {
    const db = read();
    const row = db.expenses.find((e) => e.id === id) ?? fail(errors().expenseNotFound);
    if (findPeriod(db, row.periodId).status !== "open") fail(errors().monthClosed);
    if (!db.subcategories.some((s) => s.id === input.subcategoryId)) fail(errors().chooseSubcategory);
    const title = input.title.trim();
    if (!title) fail(errors().enterTitle);
    row.subcategoryId = input.subcategoryId;
    row.title = title;
    row.amount = wholeAmount(input.amount, "amount", 1);
    row.date = validDay(input.date);
    touch(row);
    write(db);
    return toExpense(db, row);
  },

  async deleteExpense(id) {
    const db = read();
    const row = db.expenses.find((e) => e.id === id) ?? fail(errors().expenseNotFound);
    if (findPeriod(db, row.periodId).status !== "open") fail(errors().monthClosed);
    bury(db, id);
    db.expenses = db.expenses.filter((e) => e.id !== id);
    write(db);
  },

  async listCategories() {
    const db = read();
    return db.categories
      .map((category) => ({
        id: category.id,
        name: category.name,
        color: colorOf(db, category),
        budget: category.budget ?? null,
        subcategories: db.subcategories
          .filter((s) => s.categoryId === category.id)
          .map((s) => ({ id: s.id, name: s.name, color: subcategoryColorOf(db, s) }))
          .sort(byName),
      }))
      .sort(byName);
  },

  async createCategory(name) {
    const db = read();
    const clean = cleanName(name);
    if (db.categories.some((c) => sameName(c.name, clean))) {
      fail(errors().categoryNameExists);
    }
    const category = { id: newId(), name: clean, budget: null, color: leastUsedColor(db) };
    db.categories.push(touch({ ...category }));
    write(db);
    return { ...category, subcategories: [] };
  },

  async renameCategory(id, name) {
    const db = read();
    const clean = cleanName(name);
    const category = db.categories.find((c) => c.id === id) ?? fail(errors().categoryNotFound);
    if (db.categories.some((c) => c.id !== id && sameName(c.name, clean))) {
      fail(errors().categoryNameExists);
    }
    category.name = clean;
    touch(category);
    write(db);
  },

  async setCategoryColor(id, color) {
    const db = read();
    const category = db.categories.find((c) => c.id === id) ?? fail(errors().categoryNotFound);
    if (!COLOR_KEYS.includes(color)) fail(errors().chooseColor);
    // Pin every color first: an unsaved one depends on its position.
    for (const other of db.categories) {
      if (!other.color) touch(other).color = colorOf(db, other);
    }
    const used = new Set(db.categories.filter((c) => c.id !== id).map((c) => c.color));
    // Each category gets its own color, until there are more categories than colors.
    if (used.has(color) && used.size < COLOR_KEYS.length) {
      fail(errors().colorUsed);
    }
    category.color = color;
    touch(category);
    write(db);
  },

  async setCategoryBudget(id, budget) {
    const db = read();
    const category = db.categories.find((c) => c.id === id) ?? fail(errors().categoryNotFound);
    category.budget = budget === null ? null : wholeAmount(budget, "budget", 0);
    touch(category);
    write(db);
  },

  async deleteCategory(id) {
    const db = read();
    if (!db.categories.some((c) => c.id === id)) fail(errors().categoryNotFound);
    const ids = db.subcategories.filter((s) => s.categoryId === id).map((s) => s.id);
    if (db.expenses.some((e) => ids.includes(e.subcategoryId))) fail(errors().hasExpenses);
    bury(db, id, ...ids);
    db.categories = db.categories.filter((c) => c.id !== id);
    db.subcategories = db.subcategories.filter((s) => s.categoryId !== id);
    write(db);
  },

  async createSubcategory(categoryId, name) {
    const db = read();
    const clean = cleanName(name);
    if (!db.categories.some((c) => c.id === categoryId)) fail(errors().categoryNotFound);
    if (db.subcategories.some((s) => s.categoryId === categoryId && sameName(s.name, clean))) {
      fail(errors().subcategoryNameExists);
    }
    const color = randomSubcategoryColor(db, categoryId);
    const subcategory = { id: newId(), categoryId, name: clean, color };
    db.subcategories.push(touch({ ...subcategory }));
    write(db);
    return { id: subcategory.id, name: subcategory.name, color };
  },

  async renameSubcategory(id, name) {
    const db = read();
    const clean = cleanName(name);
    const subcategory = db.subcategories.find((s) => s.id === id) ?? fail(errors().subcategoryNotFound);
    const taken = db.subcategories.some(
      (s) => s.id !== id && s.categoryId === subcategory.categoryId && sameName(s.name, clean),
    );
    if (taken) fail(errors().subcategoryNameExists);
    subcategory.name = clean;
    touch(subcategory);
    write(db);
  },

  async deleteSubcategory(id) {
    const db = read();
    if (!db.subcategories.some((s) => s.id === id)) fail(errors().subcategoryNotFound);
    if (db.expenses.some((e) => e.subcategoryId === id)) fail(errors().hasExpenses);
    bury(db, id);
    db.subcategories = db.subcategories.filter((s) => s.id !== id);
    write(db);
  },
};
