import { Inject, Injectable } from '@nestjs/common';
import {
  AuthenticationRegistry,
  JwtBearerProvider,
  type JwtClaims,
} from '@nestjs/authentication';
import { SUPABASE_AUTH, type SupabaseAuthConfig } from './supabase.config.js';

/** Who is calling: a user of the Supabase project. */
export type User = {
  /** `auth.users.id`, a UUID. Every row a user owns carries it. */
  id: string;
  email: string | null;
};

declare module '@nestjs/authentication' {
  interface AuthenticationTypes {
    user: User;
  }
}

/**
 * Signs callers in with the access token `POST /auth/sign-in` handed them,
 * sent as `Authorization: Bearer <token>`. Supabase Auth issued it, and it is
 * verified against the project's public signing keys.
 */
@Injectable()
export class SupabaseAuth extends JwtBearerProvider<User> {
  constructor(
    @Inject(SUPABASE_AUTH) config: SupabaseAuthConfig,
    registry: AuthenticationRegistry,
  ) {
    super({
      jwks: config.jwks,
      issuer: config.issuer,
      audience: 'authenticated',
      // Supabase signs with its own clock.
      clockTolerance: '30s',
    });
    registry.registerProvider(this);
  }

  protected validate(claims: JwtClaims): User | null {
    // Signed-in users only: not the anon or service roles.
    if (!claims.sub || claims.role !== 'authenticated') return null;
    return {
      id: claims.sub,
      email: typeof claims.email === 'string' ? claims.email : null,
    };
  }
}
