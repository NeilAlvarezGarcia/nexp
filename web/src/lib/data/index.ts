import { localStore } from "./local-store";

export { eraseLocalData } from "./local-store";
import type { DataStore } from "./store";

// The one place that decides where data lives. To move to a database, write a
// DataStore that calls the API and export it here instead.
export const store: DataStore = localStore;

export { StoreError } from "./store";
export { CATEGORY_COLORS, COLOR_KEYS, type CategoryColor } from "./colors";
export type * from "./types";
