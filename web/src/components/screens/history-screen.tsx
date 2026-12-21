"use client";

import Link from "next/link";
import { useState } from "react";
import { store, type CategorySpent, type Period, type SubcategorySpent } from "@/lib/data";
import { periodHref } from "@/lib/use-hash-ids";
import { useLoad } from "@/lib/use-load";
import { Modal } from "../dialog";
import { useT } from "../i18n";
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
  const t = useT();
  return (
    <div className="year-picker">
      <button
        type="button"
        className="btn icon-only"
        aria-label={t.history.previousYear}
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
          aria-label={t.history.nextYear}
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
  const t = useT();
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
        {t.history.spentOver(t.money(category.spent), months.length)}
      </p>
      <SplitMeter items={subcategories} budget={null} />
      <ul className="compare">
        {subcategories.map((subcategory) => (
          <li key={subcategory.id} className="compare-line">
            <ColorDot color={subcategory.color} />
            <span className="grow">{subcategory.name}</span>
            <b className={`num ${subcategory.spent ? "" : "muted"}`}>
              {t.money(subcategory.spent)}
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
  const t = useT();
  if (!entry) {
    return (
      <section className="hero" aria-label={t.history.summaryOf(year)}>
        <p className="of">{t.history.none(year)}</p>
      </section>
    );
  }
  return <YearCard year={year} entry={entry} />;
}

function YearCard({ year, entry }: { year: number; entry: Year }) {
  // The category whose subcategories are showing in the pop-up.
  const [viewing, setViewing] = useState<CategorySpent | null>(null);
  const t = useT();
  const categories = entry.categories
    .filter((category) => category.spent > 0)
    .sort((a, b) => b.spent - a.spent);

  return (
    <section className="hero" aria-label={t.history.summaryOf(year)}>
      <h2 className="hero-title">{t.history.yearlySummary}</h2>
      <div>
        <p className="label">{t.budget.spent}</p>
        <p className="big">{t.money(entry.spent)}</p>
        <p className="of">{t.budget.ofBudgeted(t.money(entry.budget))}</p>
      </div>
      <SplitMeter items={entry.categories} budget={entry.budget} />
      <ul className="compare">
        {categories.map((category) => (
          <li key={category.id}>
            <button
              type="button"
              className="compare-line compare-btn"
              aria-label={t.history.seeSubcategories(category.name, year)}
              onClick={() => setViewing(category)}
            >
              <ColorDot color={category.color} />
              <span className="grow">{category.name}</span>
              <b className="num">{t.money(category.spent)}</b>
              <span className="chev">
                <ChevronIcon size={18} />
              </span>
            </button>
          </li>
        ))}
      </ul>

      <Modal
        open={viewing !== null}
        title={viewing ? t.history.categoryIn(viewing.name, year) : ""}
        onClose={() => setViewing(null)}
        footer={
          <button type="button" className="btn primary" onClick={() => setViewing(null)}>
            {t.done}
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
  const t = useT();

  if (error) {
    return (
      <Screen title={t.nav.history}>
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
    <Screen title={t.nav.history} subtitle={t.history.subtitle}>
      <YearPicker
        year={year}
        canGoForward={year < thisYear}
        onMove={(by) => setPicked(year + by)}
      />
      <YearSummary year={year} entry={entry} />

      {entry && (
        <section className="card" aria-label={t.history.monthsOf(year)}>
          <ul>
            {entry.months.map((period) => {
              const left = period.budget - period.spent;
              return (
                <li key={period.id}>
                  <Link href={periodHref(period.id)} className="row row-link">
                    <span className="grow">
                      <span className="title">{t.periodMonth(period.name)}</span>
                      {/* On its own line: after the amounts, a phone cuts it off. */}
                      {period.closedAt && (
                        <span className="sub">
                          {t.history.range(t.day(period.openedAt), t.day(period.closedAt))}
                        </span>
                      )}
                      <span className="sub num">
                        {t.budget.of(t.money(period.spent), t.money(period.budget))}
                      </span>
                    </span>
                    <span className={`pill ${left < 0 ? "rose" : "green"}`}>
                      {left < 0
                        ? t.budget.overBy(t.money(-left))
                        : t.budget.left(t.money(left))}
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
