import { ResetPasswordScreen } from "@/components/screens/auth-screens";
import { titled } from "@/lib/i18n/metadata";

export const generateMetadata = titled((t) => t.auth.resetPassword);

export default function Page() {
  return <ResetPasswordScreen />;
}
