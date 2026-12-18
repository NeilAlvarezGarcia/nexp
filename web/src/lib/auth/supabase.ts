import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

/** False until both Supabase variables are set (see `.env.example`). */
export const authConfigured = Boolean(url && key);

/**
 * Whether the page was opened from an email link Supabase refused (expired,
 * or already used): it sends the browser back with `error_code` in the URL.
 * Read once, as the page loads, before any redirect drops it.
 */
export const linkRefused =
  typeof window !== "undefined" &&
  new URLSearchParams(`${location.hash.slice(1)}&${location.search.slice(1)}`).has("error_code");

let client: SupabaseClient | undefined;

/**
 * The Supabase client, used for signing in only: the session lives in this
 * browser, and the app's data goes through the store, not through Supabase.
 * Browser only, and only when `authConfigured`.
 */
export function supabase(): SupabaseClient {
  if (!url || !key) throw new Error("Supabase isn't configured.");
  return (client ??= createClient(url, key));
}
