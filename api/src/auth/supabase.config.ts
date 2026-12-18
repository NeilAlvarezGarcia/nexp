import { JwksClient } from '@nestjs/authentication';

/** How this API reaches Supabase Auth, and the keys that verify its tokens. */
export type SupabaseAuthConfig = {
  /** Supabase Auth's address, and its tokens' `iss`: `<project URL>/auth/v1`. */
  issuer: string;
  jwks: JwksClient;
  /** Sent as `apikey` on every call to Supabase Auth. It is public by design. */
  publishableKey: string;
  /** Replaced in the tests, which have no Supabase to call. */
  fetch: typeof fetch;
};

export const SUPABASE_AUTH = Symbol('SUPABASE_AUTH');

function required(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(
      `${name} is not set. Copy .env.example to .env and fill it in.`,
    );
  }
  return value;
}

export function supabaseAuthConfig(): SupabaseAuthConfig {
  const issuer = `${required('SUPABASE_URL').replace(/\/+$/, '')}/auth/v1`;
  return {
    issuer,
    jwks: new JwksClient(`${issuer}/.well-known/jwks.json`),
    publishableKey: required('SUPABASE_PUBLISHABLE_KEY'),
    fetch,
  };
}
