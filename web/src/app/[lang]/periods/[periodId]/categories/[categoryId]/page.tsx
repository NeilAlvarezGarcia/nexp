import { Suspense } from "react";
import { CategoryScreen } from "@/components/screens/category-screen";
import { Loading } from "@/components/ui";

// The screen reads the URL's ids, which aren't known while prerendering.
export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <CategoryScreen />
    </Suspense>
  );
}
