"use client";

import { store } from "@/lib/data";
import { useLoad } from "@/lib/use-load";
import { useT } from "../i18n";
import { OpenPeriodForm } from "../open-period-form";
import { PeriodDashboard } from "../period-dashboard";
import { ErrorNote, Loading, Screen } from "../ui";

/** The open period, or the form to open one. */
export function HomeScreen() {
  const { data: periods, error, reload } = useLoad("periods", () => store.listPeriods());
  const t = useT();

  if (error) {
    return (
      <Screen title="Nexp">
        <ErrorNote message={error} />
      </Screen>
    );
  }
  if (!periods) return <Loading />;

  const open = periods.find((period) => period.status === "open");
  if (open) return <PeriodDashboard periodId={open.id} onStatusChange={reload} />;

  return (
    <Screen title={t.home.noOpenMonth} subtitle={t.home.openOne}>
      <OpenPeriodForm existingNames={periods.map((period) => period.name)} onOpened={reload} />
    </Screen>
  );
}
