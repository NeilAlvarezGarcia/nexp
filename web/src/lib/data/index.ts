import { localStore } from "./local-store";

export { eraseLocalData, subscribeToSyncStatus, syncPending } from "./local-db";
export { startSync, syncNow } from "./sync";
import type { DataStore } from "./store";

// The one place that decides where data lives: on the device, so the app
// works offline. `./sync.ts` keeps it in step with the signed-in account.
export const store: DataStore = localStore;

export { StoreError } from "./store";
export { CATEGORY_COLORS, COLOR_KEYS, type CategoryColor } from "./colors";
export type * from "./types";
