"use client";

import Link from "next/link";
import { store } from "@/lib/data";
import { loadSampleData } from "@/lib/data/sample-data";
import { useLoad } from "@/lib/use-load";
import { ErrorNote, Loading, Screen } from "../ui";

// React runs effects twice in development. Sharing one run keeps the second
// from finding the first one's half-written data.
let loading: Promise<boolean> | undefined;

/** Development only: fills an empty app with sample data to try it out. */
export function SeedScreen() {
  const { data: loaded, error } = useLoad("seed", () => (loading ??= loadSampleData(store)));

  if (error) {
    return (
      <Screen title="Sample data">
        <ErrorNote message={error} />
      </Screen>
    );
  }
  if (loaded === undefined) return <Loading />;

  return (
    <Screen
      title="Sample data"
      subtitle={
        loaded
          ? "Loaded: a closed November and an open December."
          : "Nothing was changed: this browser already has data, and sample data only loads into an empty app."
      }
    >
      <Link href="/" className="btn primary">
        Go to Home
      </Link>
    </Screen>
  );
}
