import { CategoriesScreen } from "@/components/screens/categories-screen";
import { titled } from "@/lib/i18n/metadata";

export const generateMetadata = titled((t) => t.nav.categories);

export default function CategoriesPage() {
  return <CategoriesScreen />;
}
