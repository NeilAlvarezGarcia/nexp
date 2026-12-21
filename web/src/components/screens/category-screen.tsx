"use client";

import Link from "next/link";
import { useState } from "react";
import { budgetStatus, PILL_CLASS } from "@/lib/budget";
import { store } from "@/lib/data";
import { useHashIds, periodHref } from "@/lib/use-hash-ids";
import { useLoad } from "@/lib/use-load";
import { ExpenseDialog } from "../expense-dialog";
import { ExpenseList } from "../expense-list";
import { useT } from "../i18n";
import { PlusIcon } from "../icons";
import { ColorDot, ErrorNote, Loading, Screen, SplitMeter } from "../ui";

export function CategoryScreen() {
  const ids = useHashIds();
  if (!ids) return <Loading />;
  // A page kept from another category starts over for this one.
  return <CategoryView key={ids.join("-")} periodId={ids[0]} categoryId={ids[1]} />;
}

/** One category in a month: what was spent in its subcategories, and its expenses. */
function CategoryView({ periodId, categoryId }: { periodId: number; categoryId: number }) {
  const { data, error, reload } = useLoad(`category:${periodId}:${categoryId}`, () =>
    store.categoryDetail(periodId, categoryId),
  );
  const [adding, setAdding] = useState(false);
  // Bumped after an expense is added, to load the list below again.
  const [listVersion, setListVersion] = useState(0);
  const t = useT();
  const back = {
    href: periodHref(periodId),
    label: data ? t.periodName(data.period.name) : t.period.month,
  };

  if (error) {
    return (
      <Screen title={t.category.category} back={back}>
        <ErrorNote message={error} />
      </Screen>
    );
  }
  if (!data) return <Loading />;

  const { category, subcategories } = data;
  const status = category.budget === null ? null : budgetStatus(category.spent, category.budget, t);
  const open = data.period.status === "open";

  return (
    <Screen
      title={category.name}
      back={back}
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
          <p className="big">{t.money(category.spent)}</p>
          {category.budget !== null && (
            <p className="of">{t.budget.ofBudget(t.money(category.budget))}</p>
          )}
        </div>
        <SplitMeter items={subcategories} budget={category.budget} />
        {status && (
          <div className="hero-foot">
            <span className={`pill ${PILL_CLASS[status.level]}`}>{status.label}</span>
            <span className="small">{status.advice}</span>
          </div>
        )}
      </section>

      <section className="card">
        <div className="card-head">
          <h2>{t.category.subcategories}</h2>
        </div>
        {subcategories.length === 0 ? (
          <div className="empty">
            <p>{t.category.noSubcategories}</p>
            <Link href="/categories" className="btn">
              {t.category.addSubcategories}
            </Link>
          </div>
        ) : (
          <ul>
            {subcategories.map((subcategory) => (
              <li key={subcategory.id} className="row">
                <ColorDot color={subcategory.color} />
                <span className="grow title">{subcategory.name}</span>
                <span className={`amount ${subcategory.spent ? "" : "muted"}`}>
                  {t.money(subcategory.spent)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <ExpenseList
        key={listVersion}
        periodId={periodId}
        categoryId={categoryId}
        editable={open}
        onChanged={reload}
      />

      <ExpenseDialog
        open={adding}
        periodId={periodId}
        categoryId={categoryId}
        expense={null}
        onClose={() => setAdding(false)}
        onSaved={() => {
          setAdding(false);
          setListVersion((version) => version + 1);
          reload();
        }}
      />
    </Screen>
  );
}
