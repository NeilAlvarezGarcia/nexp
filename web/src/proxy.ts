import { NextResponse, type NextRequest } from "next/server";
import { matchLocale } from "@/lib/i18n/locales";

/**
 * Serves every page in the browser's language. The pages live under
 * `app/[lang]`, and the language never shows in the URL: `/history` is
 * answered with `/es/history` or `/en/history`, from Accept-Language.
 */
export function proxy(request: NextRequest) {
  const url = request.nextUrl.clone();
  const locale = matchLocale(request.headers.get("accept-language"));
  url.pathname = `/${locale}${url.pathname === "/" ? "" : url.pathname}`;
  return NextResponse.rewrite(url);
}

export const config = {
  // Pages only: not Next's own files, nor anything with an extension
  // (sw.js, offline.html, the manifest, icons).
  matcher: ["/((?!_next/|.*\\.[\\w]+$).*)"],
};
