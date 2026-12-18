import { SignInScreen } from "@/components/screens/auth-screens";
import { titled } from "@/lib/i18n/metadata";

export const generateMetadata = titled((t) => t.auth.signIn);

export default function Page() {
  return <SignInScreen />;
}
