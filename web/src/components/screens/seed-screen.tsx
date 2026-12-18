"use client";

import Link from "next/link";
import { store } from "@/lib/data";
import { loadSampleData } from "@/lib/data/sample-data";
import { useLoad } from "@/lib/use-load";
import { useT } from "../i18n";
import { ErrorNote, Loading, Screen } from "../ui";

// React runs effects twice in development. Sharing one run keeps the second
// from finding the first one's half-written data.
let loading: Promise<boolean> | undefined;

/** Development only: fills an empty app with sample data to try it out. */
export function SeedScreen() {
  const { data: loaded, error } = useLoad("seed", () => (loading ??= loadSampleData(store)));
  const t = useT();

  if (error) {
    return (
      <Screen title={t.seed.title}>
        <ErrorNote message={error} />
      </Screen>
    );
  }
  if (loaded === undefined) return <Loading />;

  return (
    <Screen
      title={t.seed.title}
      subtitle={loaded ? t.seed.loaded : t.seed.unchanged}
    >
      <Link href="/" className="btn primary">
        {t.seed.goHome}
      </Link>
    </Screen>
  );
}
