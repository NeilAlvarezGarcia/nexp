"use client";

import Link from "next/link";
import { useState } from "react";
import { errorMessage, parseMoney } from "@/lib/format";
import { CATEGORY_COLORS, type CategoryColor, type Expense } from "@/lib/data";
import { useT } from "./i18n";
import { BackIcon, PencilIcon, TrashIcon } from "./icons";

export function Screen({
  title,
  subtitle,
  back,
  action,
  children,
}: {
  title: string;
  subtitle?: React.ReactNode;
  back?: { href: string; label: string };
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <main className="content">
      <div className="page-head">
        <div>
          {back && (
            <Link href={back.href} className="back">
              <BackIcon size={16} />
              {back.label}
            </Link>
          )}
          <h1>{title}</h1>
          {subtitle && <p>{subtitle}</p>}
        </div>
        {action}
      </div>
      {children}
    </main>
  );
}

type Colored = { id: number; name: string; spent: number; color: CategoryColor };

/**
 * One bar with a segment, in its color, for what was spent in each item.
 * With a budget the bar is the budget and the rest stays empty; without one,
 * or past it, the segments fill the whole bar.
 */
export function SplitMeter({ items, budget }: { items: Colored[]; budget: number | null }) {
  const t = useT();
  const spent = items.reduce((total, item) => total + item.spent, 0);
  const whole = Math.max(budget ?? 0, spent);
  const segments = items.filter((item) => item.spent > 0);
  const summary = segments.length
    ? segments.map((item) => `${item.name} ${t.money(item.spent)}`).join(", ")
    : t.budget.nothingSpent;
  return (
    <div className="meter split" role="img" aria-label={t.budget.spentSummary(summary)}>
      {segments.map((item) => (
        <span
          key={item.id}
          title={`${item.name}: ${t.money(item.spent)}`}
          style={{
            width: `${(item.spent / whole) * 100}%`,
            background: CATEGORY_COLORS[item.color],
          }}
        />
      ))}
    </div>
  );
}

/** The dot that ties a row to its segment of a SplitMeter. */
export function ColorDot({ color }: { color: CategoryColor }) {
  return <span className="dot" style={{ background: CATEGORY_COLORS[color] }} />;
}

export function Loading() {
  const t = useT();
  return (
    <main className="content loading" role="status" aria-label={t.loading}>
      <span className="spinner" aria-hidden="true" />
    </main>
  );
}

export function ErrorNote({ message }: { message?: string | null }) {
  return message ? (
    <p className="alert" role="alert">
      {message}
    </p>
  ) : null;
}

/** Runs a store call from an event handler and keeps its error for display. */
export function useAction() {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const t = useT();
  async function run(action: () => Promise<unknown>): Promise<boolean> {
    setBusy(true);
    setError(null);
    try {
      await action();
      return true;
    } catch (e) {
      setError(errorMessage(e, t.somethingWrong));
      return false;
    } finally {
      setBusy(false);
    }
  }
  return { run, error, busy };
}

/** A text field for whole amounts that shows thousands separators as you type. */
export function MoneyInput({
  id,
  value,
  onChange,
  placeholder,
}: {
  id: string;
  value: number | null;
  onChange: (value: number | null) => void;
  placeholder?: string;
}) {
  const t = useT();
  return (
    <input
      id={id}
      className="input num"
      inputMode="numeric"
      autoComplete="off"
      placeholder={placeholder ?? "$0"}
      value={value === null ? "" : t.money(value)}
      onChange={(e) => onChange(parseMoney(e.target.value))}
    />
  );
}

export function ExpenseRow({
  expense,
  onEdit,
  onDelete,
}: {
  expense: Expense;
  /** Omit both for a closed period: its expenses can't be changed. */
  onEdit?: () => void;
  onDelete?: () => void;
}) {
  const t = useT();
  return (
    <li className="row">
      <span className="grow">
        <span className="title">{expense.title}</span>
        <span className="sub">
          {expense.category.name} · {expense.subcategory.name} · {t.day(expense.date)}
        </span>
      </span>
      <span className="amount">{t.money(expense.amount)}</span>
      {onEdit && (
        <button
          type="button"
          className="btn ghost sm icon-only"
          aria-label={t.editItem(expense.title)}
          onClick={onEdit}
        >
          <PencilIcon size={20} />
        </button>
      )}
      {onDelete && (
        <button
          type="button"
          className="btn ghost sm icon-only"
          aria-label={t.deleteItem(expense.title)}
          onClick={onDelete}
        >
          <TrashIcon size={20} />
        </button>
      )}
    </li>
  );
}
