import { en, type Messages } from "./en";
import { es } from "./es";
import { DEFAULT_LOCALE, isLocale, type Locale } from "./locales";

export * from "./locales";

/**
 * The months as periods are named when saved: "December 2026". Saved names
 * stay in English whatever the language, and `periodName()` shows them translated.
 */
export const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

/** A language's text, plus how it writes money, days and months. */
export type Translations = Messages & {
  locale: Locale;
  /** 1000 -> "$1,000" ("$1.000" in Spanish). Whole Colombian pesos, never decimals. */
  money: (amount: number) => string;
  /** "Dec 17", from a timestamp or from a plain day ("2026-12-17"). */
  day: (iso: string) => string;
  /** The twelve months, capitalized, January first. */
  months: string[];
  /** A saved period name in this language: "December 2026" -> "Diciembre 2026". */
  periodName: (name: string) => string;
  /** The same without its year: "December 2026" -> "Diciembre". */
  periodMonth: (name: string) => string;
};

function build(locale: Locale, tag: string, messages: Messages): Translations {
  const number = new Intl.NumberFormat(tag, { maximumFractionDigits: 0 });
  const months = MONTHS.map((_, month) => {
    const name = new Date(2000, month).toLocaleDateString(tag, { month: "long" });
    return name.charAt(0).toUpperCase() + name.slice(1);
  });
  // A name that isn't "<Month> <year>" is shown as it was saved.
  const parts = (name: string) => {
    const match = /^(\S+)\s+(\d{4})$/.exec(name);
    const month = match ? MONTHS.indexOf(match[1]) : -1;
    return match && month !== -1 ? { month: months[month], year: match[2] } : null;
  };
  return {
    ...messages,
    locale,
    months,
    money: (amount) => `$${number.format(amount)}`,
    day: (iso) => {
      // A plain day has no time zone: read it as a local date, or it can shift a day.
      const [year, month, day] = iso.split("-").map(Number);
      const date = iso.length === 10 ? new Date(year, month - 1, day) : new Date(iso);
      return date.toLocaleDateString(tag, { month: "short", day: "numeric" });
    },
    periodName: (name) => {
      const found = parts(name);
      return found ? `${found.month} ${found.year}` : name;
    },
    periodMonth: (name) => parts(name)?.month ?? (name.replace(/\s*\d{4}$/, "") || name),
  };
}

const TRANSLATIONS: Record<Locale, Translations> = {
  en: build("en", "en-US", en),
  // Colombian Spanish: plain "es" leaves four-digit amounts ungrouped.
  es: build("es", "es-CO", es),
};

export function translations(locale: Locale): Translations {
  return TRANSLATIONS[locale];
}

/**
 * The page's language, for code outside React (the store's error messages).
 * Components use `useT()` instead. Browser only: it reads <html lang>.
 */
export function currentTranslations(): Translations {
  const lang = document.documentElement.lang;
  return TRANSLATIONS[isLocale(lang) ? lang : DEFAULT_LOCALE];
}
