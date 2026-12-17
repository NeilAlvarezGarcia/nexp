"use client";

import { useParams } from "next/navigation";
import { PeriodDashboard } from "../period-dashboard";

export function PeriodScreen() {
  const { periodId } = useParams<{ periodId: string }>();
  return (
    <PeriodDashboard periodId={Number(periodId)} back={{ href: "/history", label: "History" }} />
  );
}
