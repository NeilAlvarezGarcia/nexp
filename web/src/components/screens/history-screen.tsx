"use client";

import Link from "next/link";
import { useState } from "react";
import { store, type CategorySpent, type Period, type SubcategorySpent } from "@/lib/data";
import { formatDay, formatMoney } from "@/lib/format";
import { useLoad } from "@/lib/use-load";
import { Modal } from "../dialog";
import { BackIcon, ChevronIcon } from "../icons";
import { ColorDot, ErrorNote, Loading, Screen, SplitMeter } from "../ui";

type Year = {
  year: number;
  months: Period[];
  spent: number;
  budget: number;
  /** What each category took over the year's closed months. */
  categories: CategorySpent[];
};

/** A month is named "December 2026". One named otherwise counts for the year it was opened. */
function yearOf(period: Period): number {
  const named = /(\d{4})$/.exec(period.name);
  return named ? Number(named[1]) : new Date(period.openedAt).getFullYear();
}

/** "December 2026" as "December": in History the year is the one picked above. */
function monthOf(period: Period): string {
  return period.name.replace(/\s*\d{4}$/, "") || period.name;
}

/** The closed months grouped by year, newest year first, with each year's totals. */
async function loadYears(): Promise<Year[]> {
  const closed = (await store.listPeriods()).filter(
    (period) => period.status === "closed",
  );
  const summaries = await Promise.all(
    closed.map((period) => store.periodSummary(period.id)),
  );

  const years = new Map<number, Year>();
  closed.forEach((period, index) => {
    const year = yearOf(period);
    const entry = years.get(year) ?? {
      year,
      months: [],
      spent: 0,
      budget: 0,
      categories: [],
    };
    entry.months.push(period);
    entry.spent += period.spent;
    entry.budget += period.budget;
    for (const category of summaries[index].categories) {
      const total = entry.categories.find((other) => other.id === category.id);
      if (total) total.spent += category.spent;
      else entry.categories.push({ ...category });
    }
    years.set(year, entry);
  });
  return [...years.values()].sort((a, b) => b.year - a.year);
}

/** Moves between years. Back has no limit; forward stops at the current year. */
function YearPicker({
  year,
  canGoForward,
  onMove,
}: {
  year: number;
  /** False on the current year: there is no moving into the future. */
  canGoForward: boolean;
  onMove: (by: -1 | 1) => void;
}) {
  return (
    <div className="year-picker">
      <button
        type="button"
        className="btn icon-only"
        aria-label="Previous year"
        onClick={() => onMove(-1)}
      >
        <BackIcon size={22} />
      </button>
      <span className="year-label num" aria-live="polite">
        {year}
      </span>
      {canGoForward && (
        <button
          type="button"
          className="btn icon-only"
          aria-label="Next year"
          onClick={() => onMove(1)}
        >
          <ChevronIcon size={22} />
        </button>
      )}
    </div>
  );
}

/** Inside the pop-up: what each of a category's subcategories took over the year's closed months. */
function CategoryYear({ category, months }: { category: CategorySpent; months: Period[] }) {
  const { data: subcategories, error } = useLoad(
    `category-year:${category.id}:${months.map((month) => month.id).join(",")}`,
    async () => {
      const details = await Promise.all(
        months.map((month) => store.categoryDetail(month.id, category.id)),
      );
      const totals: SubcategorySpent[] = [];
      for (const detail of details) {
        for (const subcategory of detail.subcategories) {
          const total = totals.find((other) => other.id === subcategory.id);
          if (total) total.spent += subcategory.spent;
          else totals.push({ ...subcategory });
        }
      }
      return totals.sort((a, b) => b.spent - a.spent);
    },
  );

  if (error) return <ErrorNote message={error} />;
  if (!subcategories) return null;

  return (
    <div className="form">
      <p className="small">
        {formatMoney(category.spent)} spent over {months.length} closed{" "}
        {months.length === 1 ? "month" : "months"}.
      </p>
      <SplitMeter items={subcategories} budget={null} />
      <ul className="compare">
        {subcategories.map((subcategory) => (
          <li key={subcategory.id} className="compare-line">
            <ColorDot color={subcategory.color} />
            <span className="grow">{subcategory.name}</span>
            <b className={`num ${subcategory.spent ? "" : "muted"}`}>
              {formatMoney(subcategory.spent)}
            </b>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** The year's card: spent over budgeted, and what each category took. */
function YearSummary({
  year,
  entry,
}: {
  year: number;
  /** Undefined for a year with no closed months. */
  entry: Year | undefined;
}) {
  if (!entry) {
    return (
      <section className="hero" aria-label={`${year} summary`}>
        <p className="of">No history in {year}.</p>
      </section>
    );
  }
  return <YearCard year={year} entry={entry} />;
}

function YearCard({ year, entry }: { year: number; entry: Year }) {
  // The category whose subcategories are showing in the pop-up.
  const [viewing, setViewing] = useState<CategorySpent | null>(null);
  const categories = entry.categories
    .filter((category) => category.spent > 0)
    .sort((a, b) => b.spent - a.spent);

  return (
    <section className="hero" aria-label={`${year} summary`}>
      <h2 className="hero-title">Yearly summary</h2>
      <div>
        <p className="label">Spent</p>
        <p className="big">{formatMoney(entry.spent)}</p>
        <p className="of">of {formatMoney(entry.budget)} budgeted</p>
      </div>
      <SplitMeter items={entry.categories} budget={entry.budget} />
      <ul className="compare">
        {categories.map((category) => (
          <li key={category.id}>
            <button
              type="button"
              className="compare-line compare-btn"
              aria-label={`${category.name}: see its subcategories in ${year}`}
              onClick={() => setViewing(category)}
            >
              <ColorDot color={category.color} />
              <span className="grow">{category.name}</span>
              <b className="num">{formatMoney(category.spent)}</b>
              <span className="chev">
                <ChevronIcon size={18} />
              </span>
            </button>
          </li>
        ))}
      </ul>

      <Modal
        open={viewing !== null}
        title={viewing ? `${viewing.name} in ${year}` : ""}
        onClose={() => setViewing(null)}
        footer={
          <button type="button" className="btn primary" onClick={() => setViewing(null)}>
            Done
          </button>
        }
      >
        {viewing && <CategoryYear category={viewing} months={entry.months} />}
      </Modal>
    </section>
  );
}

/** The closed months, a year at a time, under that year's summary. The open one lives on Home. */
export function HistoryScreen() {
  const { data, error } = useLoad("history", async () => ({
    years: await loadYears(),
    thisYear: new Date().getFullYear(),
  }));
  // The year picked with the arrows. Until one is, the latest year with closed months shows.
  const [picked, setPicked] = useState<number | null>(null);

  if (error) {
    return (
      <Screen title="History">
        <ErrorNote message={error} />
      </Screen>
    );
  }
  if (!data) return <Loading />;

  const { years, thisYear } = data;
  // Never a future year. Any past one can be reached; one without closed months says so.
  const year =
    picked ?? years.find((entry) => entry.year <= thisYear)?.year ?? thisYear;
  const entry = years.find((other) => other.year === year);

  return (
    <Screen title="History" subtitle="Your closed months, a year at a time.">
      <YearPicker
        year={year}
        canGoForward={year < thisYear}
        onMove={(by) => setPicked(year + by)}
      />
      <YearSummary year={year} entry={entry} />

      {entry && (
        <section className="card" aria-label={`${year} months`}>
          <ul>
            {entry.months.map((period) => {
              const left = period.budget - period.spent;
              return (
                <li key={period.id}>
                  <Link href={`/periods/${period.id}`} className="row row-link">
                    <span className="grow">
                      <span className="title">{monthOf(period)}</span>
                      <span className="sub num">
                        {formatMoney(period.spent)} of{" "}
                        {formatMoney(period.budget)}
                        {period.closedAt &&
                          ` · ${formatDay(period.openedAt)} to ${formatDay(period.closedAt)}`}
                      </span>
                    </span>
                    <span className={`pill ${left < 0 ? "rose" : "green"}`}>
                      {left < 0
                        ? `Over by ${formatMoney(-left)}`
                        : `${formatMoney(left)} left`}
                    </span>
                    <span className="chev">
                      <ChevronIcon size={18} />
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </Screen>
  );
}
