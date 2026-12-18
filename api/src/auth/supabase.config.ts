import { JwksClient } from '@nestjs/authentication';

/** Where Supabase Auth's tokens come from and the keys that verify them. */
export type SupabaseAuthConfig = {
  /** The tokens' `iss`: `<project URL>/auth/v1`. */
  issuer: string;
  jwks: JwksClient;
};

export const SUPABASE_AUTH = Symbol('SUPABASE_AUTH');

export function supabaseAuthConfig(): SupabaseAuthConfig {
  const url = process.env.SUPABASE_URL?.replace(/\/+$/, '');
  if (!url) {
    throw new Error(
      'SUPABASE_URL is not set. Copy .env.example to .env and fill in the project URL.',
    );
  }
  const issuer = `${url}/auth/v1`;
  return {
    issuer,
    jwks: new JwksClient(`${issuer}/.well-known/jwks.json`),
  };
}
