import { UpdatePasswordScreen } from "@/components/screens/auth-screens";
import { titled } from "@/lib/i18n/metadata";

export const generateMetadata = titled((t) => t.auth.newPassword);

export default function Page() {
  return <UpdatePasswordScreen />;
}
