import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

/** False until both Supabase variables are set (see `.env.example`). */
export const authConfigured = Boolean(url && key);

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
