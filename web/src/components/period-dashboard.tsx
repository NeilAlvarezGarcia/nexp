"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { store, type CategorySpent, type Period } from "@/lib/data";
import { toDay } from "@/lib/format";
import { canClose, closableFrom, nextPeriodName } from "@/lib/periods";
import { budgetStatus, PILL_CLASS } from "@/lib/budget";
import { categoryHref } from "@/lib/use-hash-ids";
import { useLoad } from "@/lib/use-load";
import { Modal, useConfirm } from "./dialog";
import { ExpenseDialog } from "./expense-dialog";
import { useT } from "./i18n";
import { ChevronIcon, PencilIcon, PlusIcon, TrashIcon } from "./icons";
import { ColorDot, ErrorNote, Loading, MoneyInput, Screen, SplitMeter, useAction } from "./ui";

/**
 * The form inside the budget pop-up. The month is what a period is, so only
 * its budget can change. Mounted each time the pop-up opens.
 */
function BudgetForm({
  period,
  onSaved,
  onCancel,
}: {
  period: Period;
  onSaved: () => void;
  onCancel: () => void;
}) {
  const [budget, setBudget] = useState<number | null>(period.budget);
  const { run, error, busy } = useAction();
  const t = useT();

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (await run(() => store.updatePeriod(period.id, { budget: budget ?? 0 }))) onSaved();
  }

  return (
    <form className="form" onSubmit={submit}>
      <div className="field">
        <label htmlFor="edit-budget">{t.period.budgetFor(t.periodName(period.name))}</label>
        <MoneyInput id="edit-budget" value={budget} onChange={setBudget} />
      </div>
      <ErrorNote message={error} />
      <div className="modal-foot">
        <button type="button" className="btn ghost" onClick={onCancel}>
          {t.cancel}
        </button>
        <button className="btn primary" disabled={busy}>
          {t.save}
        </button>
      </div>
    </form>
  );
}

/** Spent against its budget when the category has one, else just what was spent. */
function CategoryRow({ category }: { category: CategorySpent }) {
  const t = useT();
  if (category.budget === null) {
    return (
      <>
        <ColorDot color={category.color} />
        <span className="grow title">{category.name}</span>
        <span className={`amount ${category.spent ? "" : "muted"}`}>
          {t.money(category.spent)}
        </span>
      </>
    );
  }
  const status = budgetStatus(category.spent, category.budget, t);
  return (
    <>
      <ColorDot color={category.color} />
      <span className="grow">
        <span className="title">{category.name}</span>
        <span className="sub num">
          {t.budget.of(t.money(category.spent), t.money(category.budget))}
        </span>
        <span className={`meter sm ${status.level}`}>
          <span style={{ width: `${status.used}%` }} />
        </span>
      </span>
      <span className={`pill ${PILL_CLASS[status.level]}`}>{status.label}</span>
    </>
  );
}

/** A period: its budget, what's spent, and its categories. */
export function PeriodDashboard({
  periodId,
  back,
  onStatusChange,
}: {
  periodId: number;
  back?: { href: string; label: string };
  /** Called after the period is closed or reopened. */
  onStatusChange?: () => void;
}) {
  const { data, error, reload } = useLoad(`summary:${periodId}`, () =>
    store.periodSummary(periodId),
  );
  const [editing, setEditing] = useState(false);
  const [adding, setAdding] = useState(false);
  // Read once, on the device: the day decides whether the month can be closed.
  const [today] = useState(() => new Date());
  const action = useAction();
  const confirm = useConfirm();
  const router = useRouter();
  const t = useT();

  if (error) {
    return (
      <Screen title={t.period.month} back={back}>
        <ErrorNote message={error} />
      </Screen>
    );
  }
  if (!data) return <Loading />;

  const { period, categories } = data;
  const open = period.status === "open";
  const remaining = period.budget - period.spent;
  const name = t.periodName(period.name);
  // A month is closed once it is over, or on its last day.
  const closable = canClose(period.name, today);
  const closeDay = closableFrom(period.name);

  async function setStatus(next: "close" | "reopen") {
    // With a fixed budget, closing a month opens the next one: nothing to ask.
    let following: { name: string; budget: number } | null = null;
    if (next === "close") {
      const [fixedBudget, periods] = await Promise.all([
        store.getFixedBudget(),
        store.listPeriods(),
      ]);
      if (fixedBudget !== null) {
        following = {
          name: nextPeriodName(periods.map((other) => other.name)),
          budget: fixedBudget,
        };
      }
      const confirmed = await confirm({
        title: t.period.closeQuestion(name),
        // The next month opens, so this one can't simply be reopened later.
        message: following
          ? t.period.closeOpensNext(t.periodName(following.name), t.money(following.budget))
          : t.period.closeMessage,
        confirmLabel: t.period.closeMonth,
      });
      if (!confirmed) return;
    }
    const done = await action.run(async () => {
      if (next === "reopen") return store.reopenPeriod(period.id);
      await store.closePeriod(period.id);
      if (following) await store.openPeriod(following);
    });
    if (done) {
      reload();
      onStatusChange?.();
    }
  }

  async function remove() {
    const confirmed = await confirm({
      title: t.deleteItemQuestion(name),
      message: period.spent > 0 ? t.period.deleteWithExpenses(t.money(period.spent)) : t.cantUndo,
      confirmLabel: t.period.deleteMonth,
    });
    if (confirmed && (await action.run(() => store.deletePeriod(period.id)))) {
      router.push("/history");
    }
  }

  return (
    <Screen
      title={name}
      back={back}
      subtitle={
        <span className={`pill ${open ? "green" : ""}`}>{open ? t.period.open : t.period.closed}</span>
      }
      action={
        open && (
          <button type="button" className="btn primary" onClick={() => setAdding(true)}>
            <PlusIcon size={18} />
            {t.expense.add}
          </button>
        )
      }
    >
      <section className="hero">
        <div>
          <p className="label">{t.budget.spent}</p>
          <p className="big">{t.money(period.spent)}</p>
          <p className="of">{t.budget.ofBudget(t.money(period.budget))}</p>
        </div>
        <SplitMeter items={categories} budget={period.budget} />
        <div className="hero-foot">
          {remaining < 0 ? (
            <span className="pill rose">{t.budget.overBy(t.money(-remaining))}</span>
          ) : (
            <span className="pill">{t.budget.left(t.money(remaining))}</span>
          )}
          <div className="actions">
            {open && (
              <button type="button" className="btn sm" onClick={() => setEditing(true)}>
                <PencilIcon size={14} />
                {t.period.editBudget}
              </button>
            )}
            {!open && (
              <button type="button" className="btn sm" disabled={action.busy} onClick={remove}>
                <TrashIcon size={14} />
                {t.period.deleteMonth}
              </button>
            )}
            {(open || period.canReopen) && (
              <button
                type="button"
                className="btn sm"
                disabled={action.busy || (open && !closable)}
                onClick={() => setStatus(open ? "close" : "reopen")}
              >
                {open ? t.period.closeMonth : t.period.reopen}
              </button>
            )}
          </div>
        </div>
      </section>

      {open && !closable && closeDay && (
        <p className="muted small">{t.period.closeFrom(t.day(toDay(closeDay)))}</p>
      )}
      <ErrorNote message={action.error} />

      <Modal open={editing && open} title={t.period.editBudget} onClose={() => setEditing(false)}>
        <BudgetForm
          period={period}
          onCancel={() => setEditing(false)}
          onSaved={() => {
            setEditing(false);
            reload();
          }}
        />
      </Modal>

      <section className="card" aria-label={t.nav.categories}>
        {categories.length === 0 ? (
          <div className="empty" style={{ borderTop: 0 }}>
            <h2>{t.period.noCategories}</h2>
            <p>{t.period.noCategoriesHint}</p>
            <Link href="/categories" className="btn">
              {t.period.createCategories}
            </Link>
          </div>
        ) : (
          <ul>
            {categories.map((category) => (
              <li key={category.id}>
                <Link href={categoryHref(period.id, category.id)} className="row row-link">
                  <CategoryRow category={category} />
                  <span className="chev">
                    <ChevronIcon size={18} />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <ExpenseDialog
        open={adding}
        periodId={period.id}
        expense={null}
        onClose={() => setAdding(false)}
        onSaved={() => {
          setAdding(false);
          reload();
        }}
      />
    </Screen>
  );
}
