import type { Metadata } from "next";
import { DEFAULT_LOCALE, isLocale, translations, type Translations } from ".";

/** A page's `generateMetadata` that titles it in the language of the URL. */
export function titled(title: (t: Translations) => string) {
  return async ({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> => {
    const { lang } = await params;
    return { title: title(translations(isLocale(lang) ? lang : DEFAULT_LOCALE)) };
  };
}
