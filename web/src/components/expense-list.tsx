"use client";

import { useState } from "react";
import { store, type Expense } from "@/lib/data";
import { formatMoney } from "@/lib/format";
import { useLoad } from "@/lib/use-load";
import { useConfirm } from "./dialog";
import { ExpenseDialog } from "./expense-dialog";
import { ErrorNote, ExpenseRow, useAction } from "./ui";

/**
 * A category's expenses in a month, latest day first, a page at a time. While
 * the month is open each one can be edited or deleted.
 */
export function ExpenseList({
  periodId,
  categoryId,
  editable,
  onChanged,
}: {
  periodId: number;
  categoryId: number;
  /** False for a closed month. */
  editable: boolean;
  /** After an expense is edited or deleted, so totals around the list can reload. */
  onChanged: () => void;
}) {
  const {
    data: page,
    error,
    reload,
  } = useLoad(`expenses:${periodId}:${categoryId}`, () =>
    store.listExpenses(periodId, { categoryId }),
  );
  // Pages loaded with "Show more", after the first one.
  const [more, setMore] = useState<{ items: Expense[]; nextCursor: string | null } | null>(null);
  const [editing, setEditing] = useState<Expense | null>(null);
  const action = useAction();
  const confirm = useConfirm();

  if (error) return <ErrorNote message={error} />;
  if (!page) return null;

  const items = more ? [...page.items, ...more.items] : page.items;
  const nextCursor = more ? more.nextCursor : page.nextCursor;

  function changed() {
    setMore(null);
    reload();
    onChanged();
  }

  async function remove(expense: Expense) {
    const confirmed = await confirm({
      title: "Delete this expense?",
      message: `${expense.title}, ${formatMoney(expense.amount)}. This can't be undone.`,
      confirmLabel: "Delete",
    });
    if (confirmed && (await action.run(() => store.deleteExpense(expense.id)))) changed();
  }

  async function showMore() {
    if (nextCursor === null) return;
    await action.run(async () => {
      const next = await store.listExpenses(periodId, { categoryId, before: nextCursor });
      setMore({ items: [...(more?.items ?? []), ...next.items], nextCursor: next.nextCursor });
    });
  }

  return (
    <>
      <ErrorNote message={action.error} />
      <section className="card" aria-label="Expenses">
        {items.length === 0 ? (
          <div className="empty" style={{ borderTop: 0 }}>
            <p>No expenses in this category for this month.</p>
          </div>
        ) : (
          <ul>
            {items.map((expense) => (
              <ExpenseRow
                key={expense.id}
                expense={expense}
                onEdit={editable ? () => setEditing(expense) : undefined}
                onDelete={editable ? () => remove(expense) : undefined}
              />
            ))}
          </ul>
        )}
        {nextCursor !== null && (
          <div className="card-foot">
            <button type="button" className="btn ghost sm" disabled={action.busy} onClick={showMore}>
              Show more
            </button>
          </div>
        )}
      </section>

      <ExpenseDialog
        open={editing !== null}
        periodId={periodId}
        expense={editing}
        onClose={() => setEditing(null)}
        onSaved={() => {
          setEditing(null);
          changed();
        }}
      />
    </>
  );
}
