import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SeedScreen } from "@/components/screens/seed-screen";

export const metadata: Metadata = { title: "Sample data" };

// Only while developing: a deployed build answers 404 here.
export default function SeedPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <SeedScreen />;
}
