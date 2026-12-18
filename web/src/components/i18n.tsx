"use client";

import { usePathname } from "next/navigation";
import { createContext, useContext } from "react";
import { DEFAULT_LOCALE, translations, type Locale, type Translations } from "@/lib/i18n";

const I18nContext = createContext<Translations>(translations(DEFAULT_LOCALE));

/** Gives the screens below the text of the language the page was served in. */
export function I18nProvider({ locale, children }: { locale: Locale; children: React.ReactNode }) {
  return <I18nContext value={translations(locale)}>{children}</I18nContext>;
}

/** The app's text and formats in the user's language: `const t = useT()`. */
export function useT(): Translations {
  return useContext(I18nContext);
}

/**
 * The path as the browser shows it: "/history". While prerendering, the path
 * is the one the proxy rewrote to ("/es/history"), so the language is taken
 * off. Like `usePathname()`, it suspends on a dynamic route.
 */
export function usePath(): string {
  const pathname = usePathname();
  const prefix = `/${useT().locale}`;
  if (pathname === prefix) return "/";
  return pathname.startsWith(`${prefix}/`) ? pathname.slice(prefix.length) : pathname;
}
