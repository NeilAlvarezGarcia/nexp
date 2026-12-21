import { MONTHS } from "./i18n";

/**
 * The month a new period is for: this one, or the next that has no period
 * yet. Returned as the name it is saved under, always in English
 * ("December 2026"): `t.periodName` shows it translated.
 */
export function nextPeriodName(existingNames: string[], today = new Date()): string {
  const nameOf = (ahead: number) => {
    const month = new Date(today.getFullYear(), today.getMonth() + ahead, 1);
    return `${MONTHS[month.getMonth()]} ${month.getFullYear()}`;
  };
  for (let ahead = 0; ahead < 120; ahead++) {
    if (!existingNames.includes(nameOf(ahead))) return nameOf(ahead);
  }
  return nameOf(120);
}

/**
 * The first day a period can be closed: the last day of its month. A month
 * is closed once it is over, or about to be. Null for a period that isn't
 * named after a month, which can be closed any day.
 */
export function closableFrom(name: string): Date | null {
  const match = /^(\S+) (\d{4})$/.exec(name);
  const month = match ? MONTHS.indexOf(match[1] as (typeof MONTHS)[number]) : -1;
  // Day 0 of the next month is the last day of this one.
  return match && month !== -1 ? new Date(Number(match[2]), month + 1, 0) : null;
}

/** Whether the period's month has reached its last day. */
export function canClose(name: string, today = new Date()): boolean {
  const from = closableFrom(name);
  return !from || today >= from;
}
