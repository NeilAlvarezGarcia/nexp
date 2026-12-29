"use client";

import { useRouter } from "next/navigation";
import { createContext, Suspense, useContext, useEffect, useSyncExternalStore } from "react";
import { api, freshSession } from "@/lib/api";
import {
  authConfigured,
  getSession,
  linkRefused,
  setSession,
  subscribeToSession,
  type Session,
} from "@/lib/auth/session";
import { startSync, syncNow } from "@/lib/data";
import { usePath } from "./i18n";
import { InstallScreen, useInstall } from "./install";
import { Loading } from "./ui";

type Auth =
  /** No API to sign in with: the app runs without sign-in. */
  | { status: "off" }
  /** Reading the saved session. */
  | { status: "loading" }
  | { status: "signedOut" }
  | { status: "signedIn"; session: Session };

const AuthContext = createContext<Auth>({ status: "off" });

/** Who is signed in. Call the API with `api()`, which sends and renews the session's token. */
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

/** Ends the session here and, when it can be reached, at the API. */
export async function signOut(): Promise<void> {
  // What was changed here goes to the account first, if it can be reached.
  await syncNow();
  try {
    await api("/auth/sign-out", { method: "POST" });
  } catch {
    // Offline, or the session was already over: signed out here all the same.
  }
  setSession(null);
}

const LOADING = "loading" as const;

/** Keeps the session for everything below it. */
export function AuthProvider({ children }: { children: React.ReactNode }) {
  // "loading" while prerendering and hydrating: the session is this browser's.
  const session = useSyncExternalStore<Session | null | typeof LOADING>(
    subscribeToSession,
    getSession,
    () => LOADING,
  );

  // A session saved long ago is renewed as the app opens, or ended if it can't be.
  useEffect(() => {
    if (authConfigured) void freshSession();
  }, []);

  // The data is this device's first: it syncs with the account when it can.
  useEffect(() => startSync(), []);

  const auth: Auth = !authConfigured
    ? { status: "off" }
    : session === LOADING
      ? { status: "loading" }
      : session
        ? { status: "signedIn", session }
        : { status: "signedOut" };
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

  // In the browser, a signed-out visitor is first offered the installed app.
  // Not on top of what an email link came to say. Signed in, the offer is on
  // the account page.
  const install = useInstall();
  const emailLink = linkRefused || within(EITHER, pathname);
  const promote =
    auth.status === "signedOut" &&
    install !== null &&
    !install.installed &&
    !install.skipped &&
    !emailLink;

  // The sign-in pages wait for the session too, so they never show for a
  // moment under the offer to install.
  const waiting =
    promote || redirect !== null || (auth.status === "loading" && !within(EITHER, pathname));
  // The screen is always rendered, only hidden while waiting: Next prerenders
  // and checks every page, and can't when a layout leaves its children out.
  return (
    <>
      {promote ? <InstallScreen /> : waiting && <Loading />}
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
