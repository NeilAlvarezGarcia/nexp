import { SignUpScreen } from "@/components/screens/auth-screens";
import { titled } from "@/lib/i18n/metadata";

export const generateMetadata = titled((t) => t.auth.signUp);

export default function Page() {
  return <SignUpScreen />;
}
