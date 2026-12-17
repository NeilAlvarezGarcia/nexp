const money = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

/**
 * 1000 -> "$1,000". Amounts are Colombian pesos (COP) in whole units, so
 * never any decimals.
 */
export function formatMoney(amount: number): string {
  return `$${money.format(amount)}`;
}

/** What was typed -> a whole number, or null when there are no digits. */
export function parseMoney(text: string): number | null {
  const digits = text.replace(/\D/g, "");
  return digits ? Number(digits) : null;
}

/** "Dec 17", from a timestamp or from a plain day ("2026-12-17"). */
export function formatDay(iso: string): string {
  // A plain day has no time zone: read it as a local date, or it can shift a day.
  const [year, month, day] = iso.split("-").map(Number);
  const date = iso.length === 10 ? new Date(year, month - 1, day) : new Date(iso);
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

/** A date as a plain local day: "2026-12-17". */
export function toDay(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Something went wrong.";
}
