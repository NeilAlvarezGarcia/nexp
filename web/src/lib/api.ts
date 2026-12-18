import { API_URL, getSession, setSession, type Session } from "./auth/session";

/** The API refused: `code` is its `errorCode` (`invalid_credentials`...), when it gave one. */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string,
  ) {
    super(message);
  }
}

type Options = {
  method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  body?: unknown;
  /** Send without the session: the sign-in routes. */
  anonymous?: boolean;
};

async function send(path: string, { method = "GET", body }: Options, token?: string) {
  const response = await fetch(`${API_URL}${path}`, {
    method,
    headers: {
      ...(body !== undefined && { "content-type": "application/json" }),
      ...(token && { authorization: `Bearer ${token}` }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (response.ok) return response.status === 204 ? undefined : response.json();
  const error = (await response.json().catch(() => ({}))) as {
    message?: string | string[];
    errorCode?: string;
  };
  const message = Array.isArray(error.message) ? error.message.join(". ") : error.message;
  throw new ApiError(message ?? response.statusText, response.status, error.errorCode);
}

// Tabs and components asking at once share one refresh: a refresh token works once.
let refreshing: Promise<Session | null> | undefined;

/** Trades the refresh token for a new session. Signs out when it is refused. */
function refresh(session: Session): Promise<Session | null> {
  refreshing ??= send("/auth/refresh", {
    method: "POST",
    body: { refreshToken: session.refreshToken },
  })
    .then(
      (next) => {
        setSession(next as Session);
        return next as Session;
      },
      (error) => {
        // Refused for good (spent, revoked): signed out. Offline: keep it for later.
        if (error instanceof ApiError) setSession(null);
        return null;
      },
    )
    .finally(() => {
      refreshing = undefined;
    });
  return refreshing;
}

/** A session whose access token has at least a minute left, or null when signed out. */
export async function freshSession(): Promise<Session | null> {
  const session = getSession();
  if (!session) return null;
  return session.expiresAt - Date.now() / 1000 > 60 ? session : refresh(session);
}

/**
 * Calls the API as the signed-in user: `await api("/periods")`. Rejects with
 * an `ApiError` when the API refuses, and with fetch's own error when it
 * can't be reached.
 */
export async function api<T = unknown>(path: string, options: Options = {}): Promise<T> {
  if (options.anonymous) return send(path, options) as Promise<T>;
  const session = await freshSession();
  try {
    return (await send(path, options, session?.accessToken)) as T;
  } catch (error) {
    // The token was revoked early: one more try with a new one.
    const current = getSession();
    if (error instanceof ApiError && error.status === 401 && current) {
      const next = await refresh(current);
      if (next) return (await send(path, options, next.accessToken)) as T;
    }
    throw error;
  }
}
