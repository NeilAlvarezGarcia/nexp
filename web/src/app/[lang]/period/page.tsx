import { PeriodScreen } from "@/components/screens/period-screen";

// Which period is in the URL's fragment ("/period#12"), which only the
// browser sees: one page for all of them, so it opens offline for any.
export default function Page() {
  return <PeriodScreen />;
}
