"use client";

import Link from "next/link";
import { useState } from "react";
import { store } from "@/lib/data";
import { MONTHS } from "@/lib/i18n";
import { useT } from "./i18n";
import { MoneyInput, ErrorNote, useAction } from "./ui";

/**
 * Opens a period for a month. The year is filled in, never typed: the months
 * are this year's, and in December next January is offered too.
 */
export function OpenPeriodForm({
  existingNames,
  fixedBudget,
  onOpened,
}: {
  /** The budget every month gets. `null` when it varies: the form asks for it. */
  fixedBudget: number | null;
  /** Names of the periods that exist: their months can't be picked again. */
  existingNames: string[];
  onOpened: () => void;
}) {
  // Rendered only once the store has loaded, so the date is never read while prerendering.
  const [today] = useState(() => new Date());
  const t = useT();
  const thisYear = today.getFullYear();
  const options = t.months.map((label, month) => ({ month, year: thisYear, label }));
  if (today.getMonth() === 11) {
    options.push({ month: 0, year: thisYear + 1, label: `${t.months[0]} ${thisYear + 1}` });
  }
  // The name it is saved under, always in English. `t.periodName` shows it translated.
  const nameOf = (index: number) => `${MONTHS[options[index].month]} ${options[index].year}`;
  const taken = (index: number) => existingNames.includes(nameOf(index));

  // This month, or the next one that has no period yet.
  const [selected, setSelected] = useState(() => {
    const current = today.getMonth();
    const next = options.findIndex((_, index) => index >= current && !taken(index));
    return next === -1 ? current : next;
  });
  const year = options[selected].year;
  const [budget, setBudget] = useState<number | null>(null);
  const { run, error, busy } = useAction();

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (await run(() => store.openPeriod({ name: nameOf(selected), budget: fixedBudget ?? budget ?? 0 }))) {
      onOpened();
    }
  }

  return (
    <section className="card">
      <div className="card-head">
        <div>
          <h2>{t.home.openAMonth}</h2>
          <p>{fixedBudget === null ? t.home.pickMonth : t.home.pickMonthOnly}</p>
        </div>
      </div>
      <form className="card-body form" style={{ paddingTop: 0 }} onSubmit={submit}>
        <div className="field">
          <label htmlFor="period-month">{t.home.month}</label>
          <div className="with-suffix">
            <select
              id="period-month"
              className="input"
              value={selected}
              onChange={(e) => setSelected(Number(e.target.value))}
            >
              {options.map(({ label }, index) => (
                <option key={label} value={index} disabled={taken(index)}>
                  {label}
                  {taken(index) ? t.home.alreadyExists : ""}
                </option>
              ))}
            </select>
            <span className="suffix num" aria-label={t.home.year(year)}>
              {year}
            </span>
          </div>
        </div>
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
        <button className="btn primary block" disabled={busy}>
          {t.home.open(t.periodName(nameOf(selected)))}
        </button>
      </form>
    </section>
  );
}
