import { formatMoney } from "./format";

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

/** Where spending stands against a budget. */
export function budgetStatus(spent: number, budget: number): BudgetStatus {
  const remaining = budget - spent;
  const used = budget > 0 ? Math.min(100, (spent / budget) * 100) : spent > 0 ? 100 : 0;
  if (remaining < 0) {
    return {
      level: "over",
      remaining,
      used: 100,
      label: `Over by ${formatMoney(-remaining)}`,
      advice: "Over budget. Don't spend more here this month.",
    };
  }
  if (spent >= budget * CAREFUL_FROM) {
    return {
      level: "careful",
      remaining,
      used,
      label: `${formatMoney(remaining)} left`,
      advice:
        remaining === 0
          ? "The budget is used up. Don't spend more here this month."
          : "Almost used up. Spend here only if you need to.",
    };
  }
  return {
    level: "ok",
    remaining,
    used,
    label: `${formatMoney(remaining)} left`,
    advice: "On track. You're good to spend from this budget.",
  };
}

export const PILL_CLASS = { ok: "green", careful: "amber", over: "rose" } as const;
