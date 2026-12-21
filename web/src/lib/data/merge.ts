import type { CategoryColor } from "./colors";
import type { Period } from "./types";

// The app's data as one document: what a device keeps in localStorage and
// what an account keeps on the server. Devices sync by merging the two.

/** When a row last changed, in ms. Missing on rows saved before devices synced. */
type Stamped = { updatedAt?: number };

export type PeriodRow = Omit<Period, "spent" | "canReopen"> & Stamped;
export type ExpenseRow = Stamped & {
  id: number;
  periodId: number;
  subcategoryId: number;
  title: string;
  amount: number;
  /** Missing on expenses saved before a date could be chosen. */
  date?: string;
  createdAt: string;
};
// `budget` and `color` are missing on categories saved before they existed.
export type CategoryRow = Stamped & {
  id: number;
  name: string;
  budget?: number | null;
  color?: CategoryColor;
};
export type SubcategoryRow = Stamped & {
  id: number;
  categoryId: number;
  name: string;
  color?: CategoryColor;
};
export type Db = {
  periods: PeriodRow[];
  categories: CategoryRow[];
  subcategories: SubcategoryRow[];
  expenses: ExpenseRow[];
  /** Missing, like `null`, when the budget is chosen for each period. */
  fixedBudget?: number | null;
  fixedBudgetAt?: number;
  /**
   * The ids of deleted rows and when they went, so that a device which still
   * has one drops it instead of bringing it back.
   */
  deleted?: Record<string, number>;
};

export const emptyDb = (): Db => ({ periods: [], categories: [], subcategories: [], expenses: [] });

/** Where a period sorts: by when it was opened. Ids are random and say nothing. */
export const openedKey = (period: { openedAt: string; id: number }) =>
  `${period.openedAt}#${String(period.id).padStart(16, "0")}`;

type Row = Stamped & { id: number };

/** Every row of both, the later change winning where both have it. Ties go to `mine`. */
function union<T extends Row>(mine: T[], theirs: T[]): T[] {
  const byId = new Map<number, T>();
  for (const row of [...mine, ...theirs]) {
    const have = byId.get(row.id);
    if (!have || (row.updatedAt ?? 0) > (have.updatedAt ?? 0)) byId.set(row.id, row);
  }
  return [...byId.values()];
}

/**
 * Two copies of a user's data as one: each row as it was last changed, minus
 * what either side deleted since. What the rules of the app forbid but two
 * devices can do apart is put right: an expense keeps the subcategory it was
 * filed under even if another device deleted that, and only the month opened
 * last stays open.
 */
export function merge(mine: Db, theirs: Db, now = Date.now()): Db {
  const deleted: Record<string, number> = { ...theirs.deleted };
  for (const [id, at] of Object.entries(mine.deleted ?? {})) {
    deleted[id] = Math.max(at, deleted[id] ?? 0);
  }
  // Deleted, and not changed since on a device that hadn't heard.
  const alive = (row: Row) => !(deleted[row.id] >= (row.updatedAt ?? 0));

  const periods = union(mine.periods, theirs.periods).filter(alive);
  const periodIds = new Set(periods.map((period) => period.id));

  const allCategories = union(mine.categories, theirs.categories);
  const categoryIds = new Set(allCategories.map((category) => category.id));
  const allSubcategories = union(mine.subcategories, theirs.subcategories).filter((subcategory) =>
    categoryIds.has(subcategory.categoryId),
  );
  const subcategoryIds = new Set(allSubcategories.map((subcategory) => subcategory.id));

  const expenses = union(mine.expenses, theirs.expenses).filter(
    (expense) =>
      alive(expense) && periodIds.has(expense.periodId) && subcategoryIds.has(expense.subcategoryId),
  );

  // A deleted subcategory stays while an expense is filed under it, and a
  // deleted category while it has a subcategory.
  const filedUnder = new Set(expenses.map((expense) => expense.subcategoryId));
  const subcategories = allSubcategories.filter(
    (subcategory) => alive(subcategory) || filedUnder.has(subcategory.id),
  );
  const parents = new Set(subcategories.map((subcategory) => subcategory.categoryId));
  const categories = allCategories.filter(
    (category) => alive(category) || parents.has(category.id),
  );
  for (const kept of [...subcategories, ...categories]) delete deleted[kept.id];

  // One open month: the one opened last.
  const open = periods.filter((period) => period.status === "open");
  const latest = open.reduce<PeriodRow | undefined>(
    (best, period) => (!best || openedKey(period) > openedKey(best) ? period : best),
    undefined,
  );
  const settled = periods.map((period) =>
    period.status === "open" && period !== latest
      ? { ...period, status: "closed" as const, closedAt: new Date(now).toISOString(), updatedAt: now }
      : period,
  );

  const theirBudgetIsNewer = (theirs.fixedBudgetAt ?? 0) > (mine.fixedBudgetAt ?? 0);
  const budget = theirBudgetIsNewer ? theirs : mine;

  const merged: Db = { periods: settled, categories, subcategories, expenses };
  if (budget.fixedBudgetAt !== undefined) {
    merged.fixedBudget = budget.fixedBudget ?? null;
    merged.fixedBudgetAt = budget.fixedBudgetAt;
  } else if (mine.fixedBudget != null) {
    merged.fixedBudget = mine.fixedBudget;
  }
  if (Object.keys(deleted).length > 0) merged.deleted = deleted;
  return merged;
}

/** The same text for the same data, whatever order its rows and keys are in. */
export function canonical(db: Db): string {
  const ordered = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(ordered);
    if (value === null || typeof value !== "object") return value;
    const object = value as Record<string, unknown>;
    return Object.fromEntries(
      Object.keys(object)
        .filter((key) => object[key] !== undefined)
        .sort()
        .map((key) => [key, ordered(object[key])]),
    );
  };
  const byId = <T extends Row>(rows: T[]) => [...rows].sort((a, b) => a.id - b.id);
  return JSON.stringify(
    ordered({
      periods: byId(db.periods),
      categories: byId(db.categories),
      subcategories: byId(db.subcategories),
      expenses: byId(db.expenses),
      fixedBudget: db.fixedBudget ?? null,
      fixedBudgetAt: db.fixedBudgetAt ?? 0,
      deleted: db.deleted ?? {},
    }),
  );
}
