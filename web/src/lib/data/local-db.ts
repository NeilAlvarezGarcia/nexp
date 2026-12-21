import { authConfigured, getSession, userIdOf } from "../auth/session";
import { emptyDb, type Db } from "./merge";

// The data this browser keeps, as one JSON document in localStorage. Each
// account has its own, so signing in as somebody else never mixes them up,
// and changes made offline wait under their account until it can sync.

/** Where the data lives without sign-in, and where it lived before accounts had their own. */
const SHARED_KEY = "n-exp:v1";
const dataKey = (userId: string | null) => (userId ? `${SHARED_KEY}:${userId}` : SHARED_KEY);
const metaKey = (userId: string) => `n-exp:sync:${userId}`;

export type SyncMeta = {
  /** The server's version this device last merged with. 0 before the first sync. */
  version: number;
  /** Changed here since. */
  dirty: boolean;
  /**
   * The data was here before this account synced: it is the account's only
   * if the account turns out to have none of its own.
   */
  adopted?: boolean;
};

/** Whose data the app is working on: null without sign-in. */
export function currentUserId(): string | null {
  if (!authConfigured) return null;
  const session = getSession();
  return session ? userIdOf(session) : null;
}

export function getMeta(userId: string): SyncMeta | null {
  try {
    return JSON.parse(localStorage.getItem(metaKey(userId)) ?? "null") as SyncMeta | null;
  } catch {
    return null;
  }
}

const statusListeners = new Set<() => void>();

export function setMeta(userId: string, meta: SyncMeta): void {
  localStorage.setItem(metaKey(userId), JSON.stringify(meta));
  statusListeners.forEach((listener) => listener());
}

/** Tells when what is waiting to sync changes. */
export function subscribeToSyncStatus(listener: () => void): () => void {
  statusListeners.add(listener);
  return () => statusListeners.delete(listener);
}

/** True while this device has changes the account doesn't have yet. */
export function syncPending(): boolean {
  const userId = currentUserId();
  if (!userId) return false;
  return getMeta(userId)?.dirty ?? true;
}

function parse(raw: string | null): Db {
  return raw ? { ...emptyDb(), ...(JSON.parse(raw) as Db) } : emptyDb();
}

export function readDb(userId = currentUserId()): Db {
  const raw = localStorage.getItem(dataKey(userId));
  // An account's first time on this device: what the device already had is
  // shown as its own until the first sync says otherwise.
  if (raw === null && userId && !getMeta(userId)) {
    const shared = localStorage.getItem(SHARED_KEY);
    if (shared !== null) {
      localStorage.setItem(dataKey(userId), shared);
      localStorage.removeItem(SHARED_KEY);
      setMeta(userId, { version: 0, dirty: true, adopted: true });
      return parse(shared);
    }
  }
  return parse(raw);
}

const writeListeners = new Set<() => void>();
const replaceListeners = new Set<() => void>();

/** Saves a change made on this device, which then waits to sync. */
export function writeDb(db: Db, userId = currentUserId()): void {
  localStorage.setItem(dataKey(userId), JSON.stringify(db));
  if (!userId) return;
  const meta = getMeta(userId);
  setMeta(userId, { ...meta, version: meta?.version ?? 0, dirty: true });
  writeListeners.forEach((listener) => listener());
}

/** Saves what a sync brought: nothing new to send, but the screens are out of date. */
export function replaceDb(userId: string, db: Db): void {
  localStorage.setItem(dataKey(userId), JSON.stringify(db));
  replaceListeners.forEach((listener) => listener());
}

/** Puts back what a device had before an account that has its own data signed in. */
export function setAside(db: Db): void {
  if (localStorage.getItem(SHARED_KEY) === null) {
    localStorage.setItem(SHARED_KEY, JSON.stringify(db));
  }
}

export function onLocalWrite(listener: () => void): () => void {
  writeListeners.add(listener);
  return () => writeListeners.delete(listener);
}

/** Tells the screens to load again: a sync changed the data under them. */
export function onDataReplaced(listener: () => void): () => void {
  replaceListeners.add(listener);
  return () => replaceListeners.delete(listener);
}

/** Forgets what this browser keeps for the account: it is gone. */
export function eraseLocalData(userId = currentUserId()): void {
  localStorage.removeItem(dataKey(userId));
  if (userId) localStorage.removeItem(metaKey(userId));
}
