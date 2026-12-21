"use client";

import { useHashIds } from "@/lib/use-hash-ids";
import { useT } from "../i18n";
import { PeriodDashboard } from "../period-dashboard";
import { Loading } from "../ui";

export function PeriodScreen() {
  const ids = useHashIds();
  const t = useT();
  if (!ids) return <Loading />;
  return (
    <PeriodDashboard
      // A page kept from another period starts over for this one.
      key={ids[0]}
      periodId={ids[0]}
      back={{ href: "/history", label: t.nav.history }}
    />
  );
}
