"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { budgetStatus, PILL_CLASS } from "@/lib/budget";
import { store } from "@/lib/data";
import { formatMoney } from "@/lib/format";
import { useLoad } from "@/lib/use-load";
import { ExpenseDialog } from "../expense-dialog";
import { ExpenseList } from "../expense-list";
import { PlusIcon } from "../icons";
import { ColorDot, ErrorNote, Loading, Screen, SplitMeter } from "../ui";

/** One category in a month: what was spent in its subcategories, and its expenses. */
export function CategoryScreen() {
  const params = useParams<{ periodId: string; categoryId: string }>();
  const periodId = Number(params.periodId);
  const categoryId = Number(params.categoryId);
  const { data, error, reload } = useLoad(`category:${periodId}:${categoryId}`, () =>
    store.categoryDetail(periodId, categoryId),
  );
  const [adding, setAdding] = useState(false);
  // Bumped after an expense is added, to load the list below again.
  const [listVersion, setListVersion] = useState(0);
  const back = { href: `/periods/${periodId}`, label: data?.period.name ?? "Month" };

  if (error) {
    return (
      <Screen title="Category" back={back}>
        <ErrorNote message={error} />
      </Screen>
    );
  }
  if (!data) return <Loading />;

  const { category, subcategories } = data;
  const status = category.budget === null ? null : budgetStatus(category.spent, category.budget);
  const open = data.period.status === "open";

  return (
    <Screen
      title={category.name}
      back={back}
      action={
        open && (
          <button type="button" className="btn primary" onClick={() => setAdding(true)}>
            <PlusIcon size={18} />
            Add expense
          </button>
        )
      }
    >
      <section className="hero">
        <div>
          <p className="label">Spent</p>
          <p className="big">{formatMoney(category.spent)}</p>
          {category.budget !== null && (
            <p className="of">of {formatMoney(category.budget)} budget</p>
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
          <h2>Subcategories</h2>
        </div>
        {subcategories.length === 0 ? (
          <div className="empty">
            <p>This category has no subcategories yet.</p>
            <Link href="/categories" className="btn">
              Add subcategories
            </Link>
          </div>
        ) : (
          <ul>
            {subcategories.map((subcategory) => (
              <li key={subcategory.id} className="row">
                <ColorDot color={subcategory.color} />
                <span className="grow title">{subcategory.name}</span>
                <span className={`amount ${subcategory.spent ? "" : "muted"}`}>
                  {formatMoney(subcategory.spent)}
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
