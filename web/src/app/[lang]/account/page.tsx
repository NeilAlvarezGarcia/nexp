import { AccountScreen } from "@/components/screens/account-screen";
import { titled } from "@/lib/i18n/metadata";

export const generateMetadata = titled((t) => t.nav.account);

export default function Page() {
  return <AccountScreen />;
}
