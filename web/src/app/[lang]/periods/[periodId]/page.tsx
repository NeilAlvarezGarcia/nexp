import { Suspense } from "react";
import { PeriodScreen } from "@/components/screens/period-screen";
import { Loading } from "@/components/ui";

// The screen reads the URL's ids, which aren't known while prerendering.
export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <PeriodScreen />
    </Suspense>
  );
}
