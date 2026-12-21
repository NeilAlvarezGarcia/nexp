// The signed-in session, kept in this browser. The API hands it out
// (`POST /auth/sign-in`) and takes its access token on every other call.

export type Session = {
  accessToken: string;
  /** Trades for a new session when the access token runs out. Single use. */
  refreshToken: string;
  /** When the access token stops working, in seconds since the epoch. */
  expiresAt: number;
};

const KEY = "n-exp:session";

/** The API's address. Without it the app runs with no sign-in, on this browser's data. */
export const API_URL = process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, "") ?? "";
export const authConfigured = API_URL !== "";

const listeners = new Set<() => void>();
// Parsed once per change: `useSyncExternalStore` needs the same object back.
let cached: { raw: string | null; session: Session | null } | undefined;

export function getSession(): Session | null {
  const raw = localStorage.getItem(KEY);
  if (cached?.raw !== raw) {
    let session: Session | null = null;
    try {
      session = raw ? (JSON.parse(raw) as Session) : null;
    } catch {
      // Not ours, or cut short: the same as signed out.
    }
    cached = { raw, session };
  }
  return cached.session;
}

// Read on every access to the data, so the last token's claims are kept.
let claims: { token: string; sub: string | null; email: string | null } | undefined;

/** What the access token says about its user. Nulls when it can't be read. */
function claimsOf(session: Session) {
  if (claims?.token !== session.accessToken) {
    const text = (value: unknown) => (typeof value === "string" && value ? value : null);
    let payload: { sub?: unknown; email?: unknown } = {};
    try {
      const part = session.accessToken.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
      const bytes = Uint8Array.from(atob(part), (char) => char.charCodeAt(0));
      payload = JSON.parse(new TextDecoder().decode(bytes)) as typeof payload;
    } catch {
      // Not a token we can read: nobody we know.
    }
    claims = { token: session.accessToken, sub: text(payload.sub), email: text(payload.email) };
  }
  return claims;
}

/** The email the session was issued to. */
export function emailOf(session: Session): string | null {
  return claimsOf(session).email;
}

/** The id of the session's user: what their data is kept under. */
export function userIdOf(session: Session): string | null {
  return claimsOf(session).sub;
}

/** Signs this browser in, or out with `null`. Every tab follows. */
export function setSession(session: Session | null): void {
  if (session) localStorage.setItem(KEY, JSON.stringify(session));
  else localStorage.removeItem(KEY);
  listeners.forEach((listener) => listener());
}

export function subscribeToSession(listener: () => void): () => void {
  // Another tab signing in or out reaches this one as a storage event.
  const onStorage = (event: StorageEvent) => {
    if (event.key === KEY || event.key === null) listener();
  };
  listeners.add(listener);
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

/**
 * What an email link brought back, read once as the page loads. Supabase's
 * confirmation and reset links end at the app with the new session in the
 * URL's fragment, or with `error_code` when the link is expired or used.
 */
function readEmailLink(): { refused: boolean } {
  if (typeof window === "undefined") return { refused: false };
  const params = new URLSearchParams(location.hash.slice(1));
  const refused = params.has("error_code") || new URLSearchParams(location.search).has("error_code");
  const accessToken = params.get("access_token");
  const refreshToken = params.get("refresh_token");
  if (accessToken && refreshToken) {
    const expiresAt =
      Number(params.get("expires_at")) ||
      Math.floor(Date.now() / 1000) + (Number(params.get("expires_in")) || 3600);
    setSession({ accessToken, refreshToken, expiresAt });
  }
  // Tokens don't stay in the address bar or the history.
  if (accessToken || refused) {
    history.replaceState(history.state, "", location.pathname + location.search);
  }
  return { refused };
}

/** True when the page was opened from a confirmation or reset link that no longer works. */
export const linkRefused = readEmailLink().refused;
