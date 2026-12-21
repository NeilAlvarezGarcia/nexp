import type { CategoryColor } from "./colors";
import type {
  Category,
  CategoryDetail,
  Expense,
  ExpensePage,
  NewExpense,
  Period,
  PeriodSummary,
  Subcategory,
} from "./types";

/**
 * Everything the screens need from storage. Screens only ever talk to this
 * interface, so where the data lives (localStorage today, a database behind
 * the API later) is one implementation chosen in `./index.ts`.
 *
 * Every method is async, and rejects with a `StoreError` whose message can be
 * shown to the user when a rule is broken.
 */
export interface DataStore {
  listPeriods(): Promise<Period[]>;
  /** Rejects while another period is open, or when one has this name. */
  openPeriod(input: { name: string; budget: number }): Promise<Period>;
  /** Rejects when the period is closed. */
  updatePeriod(id: number, changes: { name?: string; budget?: number }): Promise<Period>;
  closePeriod(id: number): Promise<Period>;
  /** Deletes the period and every expense in it. */
  deletePeriod(id: number): Promise<void>;
  /** Only the newest period, and only while no period is open. */
  reopenPeriod(id: number): Promise<Period>;

  /**
   * The budget every new period gets, or `null` when it varies and is asked
   * for each time one is opened.
   */
  getFixedBudget(): Promise<number | null>;
  setFixedBudget(budget: number | null): Promise<void>;

  periodSummary(periodId: number): Promise<PeriodSummary>;
  categoryDetail(periodId: number, categoryId: number): Promise<CategoryDetail>;

  /**
   * A period's expenses, latest day first, optionally only one category's.
   * Pass a page's `nextCursor` as `before` for the next one.
   */
  listExpenses(
    periodId: number,
    page?: { categoryId?: number; limit?: number; before?: string },
  ): Promise<ExpensePage>;
  /** Rejects when the period is closed. */
  createExpense(periodId: number, input: NewExpense): Promise<Expense>;
  /** Rejects when the expense's period is closed. */
  updateExpense(id: number, input: NewExpense): Promise<Expense>;
  /** Rejects when the expense's period is closed. */
  deleteExpense(id: number): Promise<void>;

  listCategories(): Promise<Category[]>;
  /** It gets the color the fewest categories use. */
  createCategory(name: string): Promise<Category>;
  renameCategory(id: number, name: string): Promise<void>;
  /** Rejects a color another category has, while there are free ones left. */
  setCategoryColor(id: number, color: CategoryColor): Promise<void>;
  /** The budget it gets each period. `null` removes it. */
  setCategoryBudget(id: number, budget: number | null): Promise<void>;
  /** Deletes its subcategories too. Rejects when one of them has expenses. */
  deleteCategory(id: number): Promise<void>;
  /** It gets a random color, one its siblings don't have while any is free. */
  createSubcategory(categoryId: number, name: string): Promise<Subcategory>;
  renameSubcategory(id: number, name: string): Promise<void>;
  /** Rejects when it has expenses. */
  deleteSubcategory(id: number): Promise<void>;
}

export class StoreError extends Error {}
