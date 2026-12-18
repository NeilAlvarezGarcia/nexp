import type { Translations } from "./i18n";

/** From this share of a budget on, spending there needs care. */
const CAREFUL_FROM = 0.8;

export type BudgetStatus = {
  /** ok: fine to spend. careful: nearly used up. over: spent more than the budget. */
  level: "ok" | "careful" | "over";
  /** Negative once over. */
  remaining: number;
  /** How full the meter is, 0 to 100. */
  used: number;
  /** A few words for a pill: "$120,000 left", "Over by $9,500". */
  label: string;
  /** Whether it's fine to keep spending from this budget. */
  advice: string;
};

/** Where spending stands against a budget, worded in the language of `t`. */
export function budgetStatus(spent: number, budget: number, t: Translations): BudgetStatus {
  const remaining = budget - spent;
  const used = budget > 0 ? Math.min(100, (spent / budget) * 100) : spent > 0 ? 100 : 0;
  if (remaining < 0) {
    return {
      level: "over",
      remaining,
      used: 100,
      label: t.budget.overBy(t.money(-remaining)),
      advice: t.budget.adviceOver,
    };
  }
  if (spent >= budget * CAREFUL_FROM) {
    return {
      level: "careful",
      remaining,
      used,
      label: t.budget.left(t.money(remaining)),
      advice: remaining === 0 ? t.budget.adviceUsedUp : t.budget.adviceCareful,
    };
  }
  return {
    level: "ok",
    remaining,
    used,
    label: t.budget.left(t.money(remaining)),
    advice: t.budget.adviceOk,
  };
}

export const PILL_CLASS = { ok: "green", careful: "amber", over: "rose" } as const;
