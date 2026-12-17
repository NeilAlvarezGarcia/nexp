"use client";

import { useState } from "react";
import { store } from "@/lib/data";
import { MoneyInput, ErrorNote, useAction } from "./ui";

const MONTHS = Array.from({ length: 12 }, (_, month) =>
  new Date(2000, month).toLocaleDateString("en-US", { month: "long" }),
);

/**
 * Opens a period for a month. The year is filled in, never typed: the months
 * are this year's, and in December next January is offered too.
 */
export function OpenPeriodForm({
  existingNames,
  onOpened,
}: {
  /** Names of the periods that exist: their months can't be picked again. */
  existingNames: string[];
  onOpened: () => void;
}) {
  // Rendered only once the store has loaded, so the date is never read while prerendering.
  const [today] = useState(() => new Date());
  const thisYear = today.getFullYear();
  const options = MONTHS.map((label, month) => ({ month, year: thisYear, label }));
  if (today.getMonth() === 11) {
    options.push({ month: 0, year: thisYear + 1, label: `${MONTHS[0]} ${thisYear + 1}` });
  }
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
    if (await run(() => store.openPeriod({ name: nameOf(selected), budget: budget ?? 0 }))) {
      onOpened();
    }
  }

  return (
    <section className="card">
      <div className="card-head">
        <div>
          <h2>Open a month</h2>
          <p>Pick the month and set a budget for it.</p>
        </div>
      </div>
      <form className="card-body form" style={{ paddingTop: 0 }} onSubmit={submit}>
        <div className="field">
          <label htmlFor="period-month">Month</label>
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
                  {taken(index) ? " (already exists)" : ""}
                </option>
              ))}
            </select>
            <span className="suffix num" aria-label={`Year ${year}`}>
              {year}
            </span>
          </div>
        </div>
        <div className="field">
          <label htmlFor="period-budget">Budget</label>
          <MoneyInput id="period-budget" value={budget} onChange={setBudget} />
          <span className="hint">You can change it later.</span>
        </div>
        <ErrorNote message={error} />
        <button className="btn primary block" disabled={busy}>
          Open {nameOf(selected)}
        </button>
      </form>
    </section>
  );
}
