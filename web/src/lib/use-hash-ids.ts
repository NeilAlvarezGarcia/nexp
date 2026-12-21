"use client";

import { useSyncExternalStore } from "react";

// A period's page and a category's keep their ids in the URL's fragment:
// "/period#12", "/period/category#12-5". The fragment never reaches the
// server, so each is a single page whatever the ids. That is what lets them
// open offline for a period created a minute ago, which no device has ever
// fetched a page for.

export const periodHref = (periodId: number) => `/period#${periodId}`;
export const categoryHref = (periodId: number, categoryId: number) =>
  `/period/category#${periodId}-${categoryId}`;

function subscribe(listener: () => void): () => void {
  window.addEventListener("hashchange", listener);
  window.addEventListener("popstate", listener);
  return () => {
    window.removeEventListener("hashchange", listener);
    window.removeEventListener("popstate", listener);
  };
}

/**
 * The ids in the URL's fragment, in order. Null while prerendering and
 * hydrating, when there is no URL to read.
 */
export function useHashIds(): number[] | null {
  const hash = useSyncExternalStore(
    subscribe,
    () => window.location.hash,
    () => null,
  );
  return hash === null ? null : hash.slice(1).split("-").map(Number);
}
