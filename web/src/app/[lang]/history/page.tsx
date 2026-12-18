import { HistoryScreen } from "@/components/screens/history-screen";
import { titled } from "@/lib/i18n/metadata";

export const generateMetadata = titled((t) => t.nav.history);

export default function HistoryPage() {
  return <HistoryScreen />;
}
