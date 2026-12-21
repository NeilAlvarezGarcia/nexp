import { Module } from '@nestjs/common';
import { AuthenticationModule } from '@nestjs/authentication';
import { AccountService } from './account.service.js';
import { AuthController } from './auth.controller.js';
import { SupabaseAuthClient } from './supabase-auth.client.js';
import { SupabaseAuth } from './supabase-auth.provider.js';
import { SUPABASE_AUTH, supabaseAuthConfig } from './supabase.config.js';

/**
 * Puts every route behind a sign-in: a request without a valid access token
 * gets a 401, unless its route is `@Public()`. Accounts live in Supabase Auth,
 * which only this API talks to: clients sign up, sign in and refresh through
 * `AuthController`.
 */
@Module({
  imports: [AuthenticationModule.forRoot({})],
  controllers: [AuthController],
  providers: [
    AccountService,
    SupabaseAuthClient,
    { provide: SUPABASE_AUTH, useFactory: supabaseAuthConfig },
    SupabaseAuth,
  ],
})
export class AuthModule {}
