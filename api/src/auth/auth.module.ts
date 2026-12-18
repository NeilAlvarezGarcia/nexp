import { Module } from '@nestjs/common';
import { AuthenticationModule } from '@nestjs/authentication';
import { SupabaseAuth } from './supabase-auth.provider.js';
import { SUPABASE_AUTH, supabaseAuthConfig } from './supabase.config.js';

/**
 * Puts every route behind a Supabase sign-in: a request without a valid
 * access token gets a 401, unless its route is `@Public()`. Signing up,
 * signing in and refreshing tokens happen between the client and Supabase.
 */
@Module({
  imports: [AuthenticationModule.forRoot({})],
  providers: [
    { provide: SUPABASE_AUTH, useFactory: supabaseAuthConfig },
    SupabaseAuth,
  ],
})
export class AuthModule {}
