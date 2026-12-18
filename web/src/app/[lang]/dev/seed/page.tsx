import { notFound } from "next/navigation";
import { SeedScreen } from "@/components/screens/seed-screen";
import { titled } from "@/lib/i18n/metadata";

export const generateMetadata = titled((t) => t.seed.title);

// Only while developing: a deployed build answers 404 here.
export default function SeedPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <SeedScreen />;
}
