import { Body, Controller, Get, Headers, HttpCode, Post } from '@nestjs/common';
import { CurrentUser, Public } from '@nestjs/authentication';
import { AccountService } from './account.service.js';
import {
  changePasswordSchema,
  credentialsSchema,
  emailSchema,
  passwordSchema,
  refreshSchema,
  type ChangePasswordBody,
  type Credentials,
  type EmailBody,
  type PasswordBody,
  type RefreshBody,
} from './auth.schemas.js';
import { SupabaseAuthClient, type Session } from './supabase-auth.client.js';
import type { User } from './supabase-auth.provider.js';

/** The web origins allowed to call this API, the first being the default. */
export function webOrigins(): string[] {
  return (process.env.WEB_ORIGIN || 'http://localhost:3000')
    .split(',')
    .map((origin) => origin.trim());
}

/**
 * Where the links in Supabase's emails send the browser back to: the site the
 * request came from, when it is one of ours. Never an address a caller made up.
 */
function siteOf(origin: string | undefined): string {
  const allowed = webOrigins();
  return origin && allowed.includes(origin) ? origin : allowed[0];
}

/** The token the guard already verified, to act on Supabase as that user. */
function bearer(authorization: string): string {
  return authorization.slice('Bearer '.length);
}

/**
 * Accounts and sessions. Clients call these and never Supabase: this API
 * passes the work on to Supabase Auth.
 */
@Controller('auth')
export class AuthController {
  constructor(
    private readonly supabase: SupabaseAuthClient,
    private readonly account: AccountService,
  ) {}

  /** `session` is null when the account must be confirmed by email first. */
  @Public()
  @Post('sign-up')
  async signUp(
    @Body({ schema: credentialsSchema }) body: Credentials,
    @Headers('origin') origin?: string,
  ): Promise<{ session: Session | null }> {
    return {
      session: await this.supabase.signUp(
        body.email,
        body.password,
        siteOf(origin),
      ),
    };
  }

  @Public()
  @Post('sign-in')
  @HttpCode(200)
  signIn(
    @Body({ schema: credentialsSchema }) body: Credentials,
  ): Promise<Session> {
    return this.supabase.signIn(body.email, body.password);
  }

  /** A new session for a refresh token, which is spent by this. */
  @Public()
  @Post('refresh')
  @HttpCode(200)
  refresh(
    @Body({ schema: refreshSchema }) body: RefreshBody,
  ): Promise<Session> {
    return this.supabase.refresh(body.refreshToken);
  }

  /** Always 204, whether or not the email has an account. */
  @Public()
  @Post('reset-password')
  @HttpCode(204)
  async resetPassword(
    @Body({ schema: emailSchema }) body: EmailBody,
    @Headers('origin') origin?: string,
  ): Promise<void> {
    await this.supabase.sendPasswordReset(
      body.email,
      `${siteOf(origin)}/update-password`,
    );
  }

  @Get('me')
  me(@CurrentUser() user: User): User {
    return user;
  }

  @Post('sign-out')
  @HttpCode(204)
  async signOut(@Headers('authorization') authorization: string) {
    await this.supabase.signOut(bearer(authorization));
  }

  /** For a signed-in user, the link in a reset email included. */
  @Post('update-password')
  @HttpCode(204)
  async updatePassword(
    @Headers('authorization') authorization: string,
    @Body({ schema: passwordSchema }) body: PasswordBody,
  ) {
    await this.supabase.updatePassword(bearer(authorization), body.password);
  }

  /** From the account page: the current password is asked for again. */
  @Post('change-password')
  @HttpCode(204)
  async changePassword(
    @CurrentUser() user: User,
    @Headers('authorization') authorization: string,
    @Body({ schema: changePasswordSchema }) body: ChangePasswordBody,
  ) {
    await this.supabase.verifyPassword(user.email, body.currentPassword);
    await this.supabase.updatePassword(bearer(authorization), body.password);
  }

  /** Deletes the account and everything it owns, for good. */
  @Post('delete-account')
  @HttpCode(204)
  async deleteAccount(
    @CurrentUser() user: User,
    @Body({ schema: passwordSchema }) body: PasswordBody,
  ) {
    await this.supabase.verifyPassword(user.email, body.password);
    await this.account.delete(user.id);
  }
}
