"use client";

import Link from "next/link";
import { useState } from "react";
import { store } from "@/lib/data";
import { nextPeriodName } from "@/lib/periods";
import { useT } from "./i18n";
import { MoneyInput, ErrorNote, useAction } from "./ui";

/**
 * Opens the next period. Its month isn't chosen: it is this month, or the
 * next one that has no period yet. With a fixed budget there is nothing to
 * fill in; otherwise the period opens once its budget is entered.
 */
export function OpenPeriodForm({
  existingNames,
  fixedBudget,
  onOpened,
}: {
  /** Names of the periods that exist: their months are taken. */
  existingNames: string[];
  /** The budget every month gets. `null` when it varies: the form asks for it. */
  fixedBudget: number | null;
  onOpened: () => void;
}) {
  // Rendered only once the store has loaded, so the date is never read while prerendering.
  const [today] = useState(() => new Date());
  const t = useT();
  const name = nextPeriodName(existingNames, today);
  const [budget, setBudget] = useState<number | null>(null);
  const { run, error, busy } = useAction();
  const amount = fixedBudget ?? budget;

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (amount === null) return;
    if (await run(() => store.openPeriod({ name, budget: amount }))) onOpened();
  }

  return (
    <section className="card">
      <div className="card-head">
        <div>
          <h2>{t.periodName(name)}</h2>
          <p>{fixedBudget === null ? t.home.enterBudget : t.home.opensWithFixed}</p>
        </div>
      </div>
      <form className="card-body form" style={{ paddingTop: 0 }} onSubmit={submit}>
        {fixedBudget === null ? (
          <div className="field">
            <label htmlFor="period-budget">{t.budget.budget}</label>
            <MoneyInput id="period-budget" value={budget} onChange={setBudget} />
            <span className="hint">{t.home.changeLater}</span>
          </div>
        ) : (
          <div className="field">
            <span className="label">{t.budget.budget}</span>
            <span className="fixed-budget num">{t.money(fixedBudget)}</span>
            <span className="hint">
              {t.home.fixedBudget} <Link href="/account">{t.home.changeIt}</Link>
            </span>
          </div>
        )}
        <ErrorNote message={error} />
        <button className="btn primary block" disabled={busy || amount === null}>
          {t.home.open(t.periodName(name))}
        </button>
      </form>
    </section>
  );
}
