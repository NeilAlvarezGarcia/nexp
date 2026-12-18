"use client";

import Link from "next/link";
import { useState } from "react";
import { budgetStatus, PILL_CLASS } from "@/lib/budget";
import { store, type Expense } from "@/lib/data";
import { toDay } from "@/lib/format";
import { useLoad } from "@/lib/use-load";
import { Modal, useNotify } from "./dialog";
import { useT } from "./i18n";
import { ErrorNote, MoneyInput, useAction } from "./ui";

/** Mounted each time the pop-up opens, so it always starts from the expense. */
function ExpenseForm({
  periodId,
  categoryId,
  expense,
  onSaved,
  onCancel,
}: {
  periodId: number;
  categoryId?: number;
  expense: Expense | null;
  onSaved: () => void;
  onCancel: () => void;
}) {
  const { data, error } = useLoad(`expense-form:${periodId}`, async () => {
    const [summary, categories] = await Promise.all([
      store.periodSummary(periodId),
      store.listCategories(),
    ]);
    return { spent: summary.categories, categories };
  });
  // What the user picked. Until they do, `subcategoryId` below falls back to a default.
  const [picked, setPicked] = useState(expense ? String(expense.subcategory.id) : "");
  const [title, setTitle] = useState(expense?.title ?? "");
  const [amount, setAmount] = useState<number | null>(expense?.amount ?? null);
  // Today for a new expense. The form mounts when the pop-up opens, never while prerendering.
  const [date, setDate] = useState(() => expense?.date ?? toDay(new Date()));
  const action = useAction();
  const notify = useNotify();
  const t = useT();

  if (error) return <ErrorNote message={error} />;
  if (!data) return <p className="muted">{t.loading}</p>;

  const groups = data.categories.filter(
    (category) =>
      category.subcategories.length > 0 && (categoryId === undefined || category.id === categoryId),
  );
  if (groups.length === 0) {
    return (
      <div className="form">
        <p>
          {categoryId === undefined
            ? t.expense.needSubcategory
            : t.expense.needSubcategoryHere}
        </p>
        <div className="modal-foot">
          <button type="button" className="btn ghost" onClick={onCancel}>
            {t.cancel}
          </button>
          <Link href="/categories" className="btn primary">
            {t.period.createCategories}
          </Link>
        </div>
      </div>
    );
  }

  // With a single subcategory to choose from, it is chosen already.
  const only =
    groups.length === 1 && groups[0].subcategories.length === 1 ? groups[0].subcategories[0] : null;
  const subcategoryId = picked || (only ? String(only.id) : "");

  // The chosen subcategory's category, and what's spent against its budget
  // without counting the expense being edited.
  const chosen = groups.find((category) =>
    category.subcategories.some((subcategory) => subcategory.id === Number(subcategoryId)),
  );
  const sameCategory = expense !== null && chosen?.id === expense.category.id;
  const spentBefore =
    (data.spent.find((category) => category.id === chosen?.id)?.spent ?? 0) -
    (sameCategory ? expense.amount : 0);
  const spentAfter = spentBefore + (amount ?? 0);
  const status = chosen && chosen.budget !== null ? budgetStatus(spentAfter, chosen.budget, t) : null;

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const input = { subcategoryId: Number(subcategoryId), title, amount: amount ?? 0, date };
    const saved = await action.run(() =>
      expense ? store.updateExpense(expense.id, input) : store.createExpense(periodId, input),
    );
    if (!saved) return;
    onSaved();
    // Remind only when this save added spending to a category that is over.
    const addedSpending = !sameCategory || input.amount > (expense?.amount ?? 0);
    if (chosen && chosen.budget !== null && status?.level === "over" && addedSpending) {
      await notify({
        title: t.expense.overTitle(chosen.name),
        message: t.expense.overMessage(
          t.money(spentAfter),
          t.money(chosen.budget),
          t.money(-status.remaining),
          chosen.name,
        ),
      });
    }
  }

  return (
    <form className="form" onSubmit={submit}>
      <div className="field">
        <label htmlFor="expense-subcategory">{t.expense.subcategory}</label>
        <select
          id="expense-subcategory"
          className="input"
          value={subcategoryId}
          onChange={(e) => setPicked(e.target.value)}
          required
        >
          <option value="" disabled>
            {t.expense.chooseOne}
          </option>
          {groups.map((category) => (
            <optgroup key={category.id} label={category.name}>
              {category.subcategories.map((subcategory) => (
                <option key={subcategory.id} value={subcategory.id}>
                  {subcategory.name}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </div>
      <div className="field">
        <label htmlFor="expense-title">{t.expense.title}</label>
        <input
          id="expense-title"
          className="input"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={120}
          placeholder={t.expense.titlePlaceholder}
          required
        />
      </div>
      <div className="field">
        <label htmlFor="expense-amount">{t.expense.amount}</label>
        <MoneyInput id="expense-amount" value={amount} onChange={setAmount} />
        {chosen && status && (
          <span className="budget-hint">
            <span className={`pill ${PILL_CLASS[status.level]}`}>
              {chosen.name}: {status.label}
            </span>
            <span className="hint">
              {amount ? t.expense.withThis : ""}
              {status.advice}
            </span>
          </span>
        )}
      </div>
      <div className="field">
        <label htmlFor="expense-date">{t.expense.date}</label>
        <input
          id="expense-date"
          type="date"
          className="input"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          required
        />
      </div>
      <ErrorNote message={action.error} />
      <div className="modal-foot">
        <button type="button" className="btn ghost" onClick={onCancel}>
          {t.cancel}
        </button>
        <button className="btn primary" disabled={action.busy}>
          {expense ? t.save : t.expense.add}
        </button>
      </div>
    </form>
  );
}

/**
 * The pop-up where an expense is added to a period or edited. `expense` is
 * null to add one.
 */
export function ExpenseDialog({
  open,
  periodId,
  categoryId,
  expense,
  onClose,
  onSaved,
}: {
  open: boolean;
  periodId: number;
  /** Offer only this category's subcategories. Omit to offer them all. */
  categoryId?: number;
  expense: Expense | null;
  onClose: () => void;
  /** After a save. The pop-up should be closed and the screen reloaded. */
  onSaved: () => void;
}) {
  const t = useT();
  return (
    <Modal open={open} title={expense ? t.expense.edit : t.expense.add} onClose={onClose}>
      <ExpenseForm
        periodId={periodId}
        categoryId={categoryId}
        expense={expense}
        onSaved={onSaved}
        onCancel={onClose}
      />
    </Modal>
  );
}
