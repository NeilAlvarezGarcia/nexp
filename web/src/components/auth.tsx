"use client";

import type { Session } from "@supabase/supabase-js";
import { useRouter } from "next/navigation";
import {
  createContext,
  Suspense,
  useContext,
  useEffect,
  useState,
  useSyncExternalStore,
} from "react";
import { authConfigured, linkRefused, supabase } from "@/lib/auth/supabase";
import { usePath } from "./i18n";
import { Loading } from "./ui";

type Auth =
  /** Supabase isn't configured: the app runs without sign-in. */
  | { status: "off" }
  /** Reading the saved session. */
  | { status: "loading" }
  | { status: "signedOut" }
  | { status: "signedIn"; session: Session };

const AuthContext = createContext<Auth>({ status: "off" });

/** Who is signed in. `session.access_token` is what the API takes as a Bearer token. */
export function useAuth(): Auth {
  return useContext(AuthContext);
}

const never = () => () => {};

/** True when the page was opened from a confirmation or reset link that no longer works. */
export function useLinkRefused(): boolean {
  // False while prerendering and hydrating, then what the URL said.
  return useSyncExternalStore(
    never,
    () => linkRefused,
    () => false,
  );
}

/** Where a signed-out visitor may be. Signed in, they lead to Home. */
const SIGNED_OUT_ONLY = ["/sign-in", "/sign-up", "/reset-password"];
/** Reached from the reset email, signed in by its link. It handles a missing session itself. */
const EITHER = ["/update-password"];

const within = (routes: string[], pathname: string) =>
  routes.some((route) => pathname === route || pathname.startsWith(`${route}/`));

/** Keeps the Supabase session for everything below it. */
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [auth, setAuth] = useState<Auth>({ status: authConfigured ? "loading" : "off" });

  useEffect(() => {
    if (!authConfigured) return;
    // Fires once with the saved session, then on every sign-in, refresh and sign-out.
    const { data } = supabase().auth.onAuthStateChange((_event, session) => {
      setAuth(session ? { status: "signedIn", session } : { status: "signedOut" });
    });
    return () => data.subscription.unsubscribe();
  }, []);

  return <AuthContext value={auth}>{children}</AuthContext>;
}

function Gate({ children }: { children: React.ReactNode }) {
  const auth = useAuth();
  const pathname = usePath();
  const router = useRouter();

  const signedOutOnly = within(SIGNED_OUT_ONLY, pathname);
  const open = signedOutOnly || within(EITHER, pathname);
  const redirect =
    auth.status === "signedOut" && !open
      ? "/sign-in"
      : auth.status === "signedIn" && signedOutOnly
        ? "/"
        : null;

  useEffect(() => {
    if (redirect) router.replace(redirect);
  }, [redirect, router]);

  const waiting = redirect !== null || (auth.status === "loading" && !open);
  // The screen is always rendered, only hidden while waiting: Next prerenders
  // and checks every page, and can't when a layout leaves its children out.
  return (
    <>
      {waiting && <Loading />}
      <div style={{ display: waiting ? "none" : "contents" }}>{children}</div>
    </>
  );
}

/**
 * Keeps the screens behind the session: signed out, every one leads to
 * sign-in. The pages are static and the data is this browser's, so this is
 * about where to go, not about protecting anything: the API checks the token
 * itself.
 */
export function AuthGate({ children }: { children: React.ReactNode }) {
  // The pathname of a dynamic route isn't known while prerendering.
  return (
    <Suspense fallback={<Loading />}>
      <Gate>{children}</Gate>
    </Suspense>
  );
}
