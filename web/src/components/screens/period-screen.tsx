"use client";

import { useParams } from "next/navigation";
import { useT } from "../i18n";
import { PeriodDashboard } from "../period-dashboard";

export function PeriodScreen() {
  const { periodId } = useParams<{ periodId: string }>();
  const t = useT();
  return (
    <PeriodDashboard
      periodId={Number(periodId)}
      back={{ href: "/history", label: t.nav.history }}
    />
  );
}
