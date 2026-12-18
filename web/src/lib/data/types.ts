// The shapes the app works with. They match what the API in `api/` returns,
// so a store backed by it needs no mapping.

import type { CategoryColor } from "./colors";

export type Period = {
  id: number;
  name: string;
  /** Whole pesos (COP): 1000, never 1000.00. */
  budget: number;
  status: "open" | "closed";
  openedAt: string;
  closedAt: string | null;
  /** Sum of the period's expenses. */
  spent: number;
  /** True for the newest period when it is closed and no period is open. */
  canReopen: boolean;
};

export type Subcategory = { id: number; name: string; color: CategoryColor };
export type Category = {
  id: number;
  name: string;
  color: CategoryColor;
  /** Optional budget for each period, in whole pesos. */
  budget: number | null;
  subcategories: Subcategory[];
};

/** A category or subcategory with what was spent in it during a period. */
export type Spent = { id: number; name: string; spent: number };

/** A category with its budget, if it has one, and what was spent against it. */
/** A subcategory with its color and what was spent in it. */
export type SubcategorySpent = Spent & { color: CategoryColor };

export type CategorySpent = Spent & { color: CategoryColor; budget: number | null };

export type Expense = {
  id: number;
  periodId: number;
  title: string;
  amount: number;
  /** The day it was spent, as a plain local day: "2026-12-17". */
  date: string;
  createdAt: string;
  subcategory: { id: number; name: string };
  category: { id: number; name: string };
};

export type PeriodSummary = { period: Period; categories: CategorySpent[] };

export type CategoryDetail = {
  period: Period;
  category: CategorySpent;
  subcategories: SubcategorySpent[];
};

export type ExpensePage = { items: Expense[]; nextCursor: string | null };

export type NewExpense = {
  subcategoryId: number;
  title: string;
  amount: number;
  /** The day it was spent: "2026-12-17". */
  date: string;
};
