import { api, ApiError } from "../api";
import { authConfigured, subscribeToSession } from "../auth/session";
import {
  currentUserId,
  getMeta,
  onLocalWrite,
  readDb,
  replaceDb,
  setAside,
  setMeta,
} from "./local-db";
import { canonical, emptyDb, merge, type Db } from "./merge";

// The app works on the copy of the data this device keeps, online or not.
// Syncing merges that copy with the account's on the server and saves the
// result to both: when the app opens, when it comes back online or to the
// front, and a moment after every change.

type Saved = { version: number; data: Db | null };

/** Counts the changes made here, to notice one made while a sync was on its way. */
let changes = 0;

async function sync(): Promise<void> {
  const userId = currentUserId();
  if (!userId || !navigator.onLine) return;

  // Saving loses to a device that saved first: merge again with what it saved.
  for (let attempt = 0; attempt < 3; attempt++) {
    let saved: Saved;
    try {
      saved = await api<Saved>("/data");
    } catch {
      return; // Offline after all, or signed out: the next sync will do it.
    }
    if (currentUserId() !== userId) return;

    let mine = readDb(userId);
    const meta = getMeta(userId);
    if (meta?.adopted && saved.data) {
      // The account has its own data: what this device had isn't the account's.
      setAside(mine);
      mine = emptyDb();
    }
    const merged = merge(mine, saved.data ?? emptyDb());
    const text = canonical(merged);
    if (text !== canonical(mine)) replaceDb(userId, merged);

    const before = changes;
    let version = saved.version;
    if (!saved.data || text !== canonical(saved.data)) {
      try {
        ({ version } = await api<{ version: number }>("/data", {
          method: "PUT",
          body: { baseVersion: saved.version, data: merged },
        }));
      } catch (error) {
        if (error instanceof ApiError && error.code === "version_conflict") continue;
        return;
      }
    }
    if (currentUserId() === userId) setMeta(userId, { version, dirty: changes !== before });
    return;
  }
}

let running: Promise<void> | undefined;
let again = false;

/** Syncs now, or right after the sync that is already running. Never rejects. */
export function syncNow(): Promise<void> {
  if (running) {
    again = true;
    return running;
  }
  running = sync()
    .catch(() => {})
    .finally(() => {
      running = undefined;
      if (again) {
        again = false;
        void syncNow();
      }
    });
  return running;
}

/** Keeps this device and the account in step for as long as the app is open. */
export function startSync(): () => void {
  if (!authConfigured) return () => {};
  let timer: ReturnType<typeof setTimeout> | undefined;
  const soon = () => {
    changes++;
    clearTimeout(timer);
    timer = setTimeout(() => void syncNow(), 800);
  };
  const now = () => void syncNow();
  const whenVisible = () => {
    if (document.visibilityState === "visible") now();
  };
  const stops = [onLocalWrite(soon), subscribeToSession(now)];
  window.addEventListener("online", now);
  window.addEventListener("focus", now);
  document.addEventListener("visibilitychange", whenVisible);
  now();
  return () => {
    clearTimeout(timer);
    stops.forEach((stop) => stop());
    window.removeEventListener("online", now);
    window.removeEventListener("focus", now);
    document.removeEventListener("visibilitychange", whenVisible);
  };
}
