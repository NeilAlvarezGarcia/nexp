import {
  BadGatewayException,
  HttpException,
  Inject,
  Injectable,
} from '@nestjs/common';
import { SUPABASE_AUTH, type SupabaseAuthConfig } from './supabase.config.js';

/** What a signed-in client holds. The access token goes in `Authorization: Bearer`. */
export type Session = {
  accessToken: string;
  /** Trades for a new session at `POST /auth/refresh`. Single use. */
  refreshToken: string;
  /** When the access token stops working, in seconds since the epoch. */
  expiresAt: number;
};

type TokenResponse = {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  expires_at?: number;
};

type ErrorResponse = {
  error_code?: string;
  msg?: string;
  message?: string;
  error_description?: string;
};

/** The statuses that say what the caller did wrong, passed on as they are. */
const CALLER_ERRORS = [400, 401, 403, 404, 409, 422, 429];

/**
 * Supabase Auth's REST API, called from the server so that clients only ever
 * talk to this API. Accounts, passwords and emails stay Supabase's job.
 *
 * A refusal from Supabase becomes an `HttpException` with the same status and
 * Supabase's `error_code` as `errorCode` (`invalid_credentials`,
 * `email_not_confirmed`, `weak_password`...), which clients translate.
 */
@Injectable()
export class SupabaseAuthClient {
  constructor(
    @Inject(SUPABASE_AUTH) private readonly config: SupabaseAuthConfig,
  ) {}

  private async call(
    method: 'POST' | 'PUT',
    path: string,
    options: {
      body?: unknown;
      query?: Record<string, string>;
      accessToken?: string;
    } = {},
  ): Promise<unknown> {
    const url = new URL(`${this.config.issuer}${path}`);
    for (const [name, value] of Object.entries(options.query ?? {})) {
      url.searchParams.set(name, value);
    }
    let response: Response;
    try {
      response = await this.config.fetch(url, {
        method,
        headers: {
          apikey: this.config.publishableKey,
          'content-type': 'application/json',
          ...(options.accessToken && {
            authorization: `Bearer ${options.accessToken}`,
          }),
        },
        body: JSON.stringify(options.body ?? {}),
        signal: AbortSignal.timeout(10_000),
      });
    } catch (cause) {
      throw new BadGatewayException('The sign-in service is unreachable', {
        cause,
      });
    }
    const data: unknown = await response.json().catch(() => ({}));
    if (response.ok) return data;

    const error = data as ErrorResponse;
    const message =
      error.msg ?? error.message ?? error.error_description ?? 'Refused';
    if (!CALLER_ERRORS.includes(response.status)) {
      throw new BadGatewayException(message);
    }
    throw new HttpException(
      { statusCode: response.status, message, errorCode: error.error_code },
      response.status,
    );
  }

  private session(data: unknown): Session | null {
    const tokens = data as TokenResponse;
    if (!tokens.access_token || !tokens.refresh_token) return null;
    return {
      accessToken: tokens.access_token,
      refreshToken: tokens.refresh_token,
      expiresAt:
        tokens.expires_at ??
        Math.floor(Date.now() / 1000) + (tokens.expires_in ?? 3600),
    };
  }

  /** `null` when the project asks new users to confirm their email first. */
  async signUp(
    email: string,
    password: string,
    redirectTo: string,
  ): Promise<Session | null> {
    return this.session(
      await this.call('POST', '/signup', {
        body: { email, password },
        query: { redirect_to: redirectTo },
      }),
    );
  }

  async signIn(email: string, password: string): Promise<Session> {
    return this.requireSession(
      await this.call('POST', '/token', {
        body: { email, password },
        query: { grant_type: 'password' },
      }),
    );
  }

  async refresh(refreshToken: string): Promise<Session> {
    return this.requireSession(
      await this.call('POST', '/token', {
        body: { refresh_token: refreshToken },
        query: { grant_type: 'refresh_token' },
      }),
    );
  }

  /**
   * Checks that `password` is this account's, before a change that the access
   * token alone shouldn't allow. A wrong one is a 400 with `wrong_password`:
   * not a 401, which would tell the client its session is over.
   */
  async verifyPassword(email: string | null, password: string): Promise<void> {
    let session: Session;
    try {
      session = await this.signIn(email ?? '', password);
    } catch (error) {
      if (error instanceof HttpException && error.getStatus() === 400) {
        throw new HttpException(
          {
            statusCode: 400,
            message: 'Wrong password',
            errorCode: 'wrong_password',
          },
          400,
        );
      }
      throw error;
    }
    // Checking signed in a second time: that session isn't kept.
    await this.signOut(session.accessToken).catch(() => {});
  }

  /** Ends this session only: the user's other devices stay signed in. */
  async signOut(accessToken: string): Promise<void> {
    await this.call('POST', '/logout', {
      accessToken,
      query: { scope: 'local' },
    });
  }

  /** Emails a link that signs the user in at `redirectTo` to choose a password. */
  async sendPasswordReset(email: string, redirectTo: string): Promise<void> {
    await this.call('POST', '/recover', {
      body: { email },
      query: { redirect_to: redirectTo },
    });
  }

  async updatePassword(accessToken: string, password: string): Promise<void> {
    await this.call('PUT', '/user', { accessToken, body: { password } });
  }

  private requireSession(data: unknown): Session {
    const session = this.session(data);
    if (!session) throw new BadGatewayException('No session was returned');
    return session;
  }
}
