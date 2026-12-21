import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import { JwksClient } from '@nestjs/authentication';
import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { generateKeyPairSync, randomUUID, sign } from 'node:crypto';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from './../src/app.module.js';
import { SUPABASE_AUTH } from './../src/auth/supabase.config.js';
import { DATABASE } from './../src/db/database.module.js';

// Stands in for Supabase Auth: a signing key, its JWKS, and tokens shaped like
// the ones a Supabase project issues.
const ISSUER = 'https://test.supabase.co/auth/v1';
const { publicKey, privateKey } = generateKeyPairSync('ec', {
  namedCurve: 'P-256',
});
const jwks = {
  keys: [{ ...publicKey.export({ format: 'jwk' }), kid: 'test', alg: 'ES256' }],
};

function tokenFor(userId: string, claims: Record<string, unknown> = {}) {
  const now = Math.floor(Date.now() / 1000);
  const encode = (value: object) =>
    Buffer.from(JSON.stringify(value)).toString('base64url');
  const body = `${encode({ alg: 'ES256', typ: 'JWT', kid: 'test' })}.${encode({
    iss: ISSUER,
    aud: 'authenticated',
    role: 'authenticated',
    sub: userId,
    email: 'someone@example.com',
    iat: now,
    exp: now + 600,
    ...claims,
  })}`;
  const signature = sign('sha256', Buffer.from(body), {
    key: privateKey,
    dsaEncoding: 'ieee-p1363',
  });
  return `${body}.${signature.toString('base64url')}`;
}

/** What the API sent to Supabase Auth, latest last. */
const sent: { method: string; path: string; query: URLSearchParams }[] = [];

// Stands in for Supabase Auth's REST API: one account, a@b.co / right-password.
async function supabaseAuth(input: RequestInfo | URL, init?: RequestInit) {
  const url = new URL(input as string | URL);
  const path = url.pathname.replace('/auth/v1', '');
  const body = JSON.parse((init?.body as string) ?? '{}') as Record<
    string,
    string
  >;
  sent.push({ method: init?.method ?? 'GET', path, query: url.searchParams });
  const refused = (status: number, error_code: string) =>
    Response.json({ code: status, error_code, msg: error_code }, { status });
  const session = () =>
    Response.json({
      access_token: tokenFor(ACCOUNT),
      refresh_token: 'refresh-1',
      expires_in: 3600,
      expires_at: Math.floor(Date.now() / 1000) + 3600,
    });
  await Promise.resolve();
  if (path === '/token' && url.searchParams.get('grant_type') === 'password') {
    return body.email === 'a@b.co' && body.password === 'right-password'
      ? session()
      : refused(400, 'invalid_credentials');
  }
  if (path === '/token') {
    return body.refresh_token === 'refresh-1'
      ? session()
      : refused(400, 'refresh_token_not_found');
  }
  if (path === '/signup') {
    return body.password.length < 8
      ? refused(422, 'weak_password')
      : Response.json({ id: ACCOUNT, email: body.email });
  }
  if (path === '/recover' || path === '/user') return Response.json({});
  if (path === '/logout') return new Response(null, { status: 204 });
  return refused(500, 'unexpected_failure');
}
const ACCOUNT = randomUUID();

/** The app's data with nothing in it. */
const empty = { periods: [], categories: [], subcategories: [], expenses: [] };

describe('Expense API (e2e)', () => {
  let app: INestApplication<App>;
  let database: ReturnType<typeof drizzle>;
  const user = randomUUID();
  /** Requests as `user`, unless another token is given. */
  const api = (token = tokenFor(user)) => {
    const server = request(app.getHttpServer());
    const as = (test: request.Test) => test.auth(token, { type: 'bearer' });
    return {
      get: (url: string) => as(server.get(url)),
      post: (url: string) => as(server.post(url)),
      patch: (url: string) => as(server.patch(url)),
      put: (url: string) => as(server.put(url)),
      delete: (url: string) => as(server.delete(url)),
    };
  };

  beforeAll(async () => {
    // Postgres in memory, set up by the same migrations Supabase gets.
    const db = drizzle({ client: new PGlite() });
    await migrate(db, { migrationsFolder: './drizzle' });
    // Supabase's own table of accounts, as far as this API touches it.
    await db.execute('create schema auth');
    await db.execute('create table auth.users (id uuid primary key)');
    await db.execute(`insert into auth.users values ('${ACCOUNT}')`);
    database = db;
    const moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(DATABASE)
      .useValue(db)
      .overrideProvider(SUPABASE_AUTH)
      .useValue({
        issuer: ISSUER,
        jwks: new JwksClient(`${ISSUER}/.well-known/jwks.json`, {
          fetch: () => Promise.resolve(Response.json(jwks)),
        }),
        publishableKey: 'sb_publishable_test',
        fetch: supabaseAuth,
      })
      .compile();
    app = moduleFixture.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('reports health without signing in', () => {
    return request(app.getHttpServer())
      .get('/health')
      .expect(200)
      .expect({ status: 'ok' });
  });

  it('answers 401 without a valid Supabase token', async () => {
    const server = request(app.getHttpServer());
    await server.get('/periods').expect(401);
    const refused = [
      'not-a-token',
      tokenFor(user, { exp: Math.floor(Date.now() / 1000) - 60 }),
      tokenFor(user, { iss: 'https://other.supabase.co/auth/v1' }),
      tokenFor(user, { aud: 'anon', role: 'anon' }),
      tokenFor(user, { role: 'service_role' }),
      // Signed by somebody else.
      tokenFor(user).replace(/[^.]+$/, 'A'.repeat(86)),
    ];
    for (const token of refused) {
      await server.get('/periods').auth(token, { type: 'bearer' }).expect(401);
    }
  });

  it('signs users up, in and out through Supabase Auth', async () => {
    const server = request(app.getHttpServer());

    // Email confirmation is on: no session until the link is opened.
    await server
      .post('/auth/sign-up')
      .set('Origin', 'http://localhost:3000')
      .send({ email: ' New@B.co ', password: 'long-enough' })
      .expect(201)
      .expect({ session: null });
    expect(sent.at(-1)?.query.get('redirect_to')).toBe('http://localhost:3000');
    // Supabase's refusals keep their status and code.
    const weak = await server
      .post('/auth/sign-up')
      .send({ email: 'new@b.co', password: 'short' })
      .expect(422);
    expect(weak.body.errorCode).toBe('weak_password');
    await server
      .post('/auth/sign-up')
      .send({ email: 'not-an-email', password: 'long-enough' })
      .expect(400);

    const wrong = await server
      .post('/auth/sign-in')
      .send({ email: 'a@b.co', password: 'wrong' })
      .expect(400);
    expect(wrong.body.errorCode).toBe('invalid_credentials');

    const session = (
      await server
        .post('/auth/sign-in')
        .send({ email: 'a@b.co', password: 'right-password' })
        .expect(200)
    ).body;
    expect(session).toEqual({
      accessToken: expect.any(String),
      refreshToken: 'refresh-1',
      expiresAt: expect.any(Number),
    });

    // The session's token opens the rest of the API.
    const signedIn = api(session.accessToken);
    await signedIn.get('/periods').expect(200).expect([]);
    await signedIn
      .get('/auth/me')
      .expect(200)
      .expect({ id: ACCOUNT, email: 'someone@example.com' });

    await server
      .post('/auth/refresh')
      .send({ refreshToken: 'refresh-1' })
      .expect(200);
    await server
      .post('/auth/refresh')
      .send({ refreshToken: 'spent' })
      .expect(400);

    // The reset link comes back to the site that asked, if it is ours.
    await server
      .post('/auth/reset-password')
      .set('Origin', 'https://evil.example')
      .send({ email: 'a@b.co' })
      .expect(204);
    expect(sent.at(-1)?.query.get('redirect_to')).toBe(
      'http://localhost:3000/update-password',
    );

    await server
      .post('/auth/update-password')
      .send({ password: 'x' })
      .expect(401);
    await signedIn
      .post('/auth/update-password')
      .send({ password: 'another-password' })
      .expect(204);
    expect(sent.at(-1)).toMatchObject({ method: 'PUT', path: '/user' });

    await server.post('/auth/sign-out').expect(401);
    await signedIn.post('/auth/sign-out').expect(204);
    expect(sent.at(-1)).toMatchObject({ method: 'POST', path: '/logout' });
  });

  it('changes the password and deletes the account, given the password', async () => {
    const account = api(tokenFor(ACCOUNT, { email: 'a@b.co' }));
    const accounts = async () =>
      (await database.execute('select id from auth.users')).rows.length;

    await request(app.getHttpServer())
      .post('/auth/change-password')
      .send({ currentPassword: 'right-password', password: 'a-new-password' })
      .expect(401);
    sent.length = 0;
    const wrong = await account
      .post('/auth/change-password')
      .send({ currentPassword: 'wrong', password: 'a-new-password' })
      .expect(400);
    expect(wrong.body.errorCode).toBe('wrong_password');
    // Nothing was changed.
    expect(sent.some(({ path }) => path === '/user')).toBe(false);

    await account
      .post('/auth/change-password')
      .send({ currentPassword: 'right-password', password: 'a-new-password' })
      .expect(204);
    // Checked the password, ended the session that took, then changed it.
    expect(sent.map(({ path }) => path).slice(-3)).toEqual([
      '/token',
      '/logout',
      '/user',
    ]);

    const period = (
      await account
        .post('/periods')
        .send({ name: 'To delete', budget: 100 })
        .expect(201)
    ).body;
    const category = (
      await account.post('/categories').send({ name: 'Mine' }).expect(201)
    ).body;
    const subcategory = (
      await account
        .post(`/categories/${category.id}/subcategories`)
        .send({ name: 'Sub' })
        .expect(201)
    ).body;
    await account
      .post(`/periods/${period.id}/expenses`)
      .send({ subcategoryId: subcategory.id, title: 'Thing', amount: 5 })
      .expect(201);
    await account
      .put('/data')
      .send({ baseVersion: 0, data: empty })
      .expect(200);
    // Somebody else's data, which must survive.
    const other = api(tokenFor(randomUUID()));
    await other.post('/categories').send({ name: 'Theirs' }).expect(201);

    await account
      .post('/auth/delete-account')
      .send({ password: 'wrong' })
      .expect(400);
    expect(await accounts()).toBe(1);
    await account
      .get('/periods')
      .expect(200)
      .expect([{ ...period, spent: 5 }]);

    await account
      .post('/auth/delete-account')
      .send({ password: 'right-password' })
      .expect(204);
    expect(await accounts()).toBe(0);
    await account.get('/periods').expect(200).expect([]);
    await account.get('/categories').expect(200).expect([]);
    await account.get('/data').expect(200).expect({ version: 0, data: null });
    const theirs = (await other.get('/categories').expect(200)).body;
    expect(theirs.map(({ name }: { name: string }) => name)).toContain(
      'Theirs',
    );
  });

  it("syncs a user's data between devices, one save at a time", async () => {
    const mine = api(tokenFor(randomUUID()));
    const theirs = api(tokenFor(randomUUID()));
    await mine.get('/data').expect(200).expect({ version: 0, data: null });
    await request(app.getHttpServer()).get('/data').expect(401);

    const first = { ...empty, periods: [{ id: 1, name: 'May 2026' }] };
    await mine
      .put('/data')
      .send({ baseVersion: 0, data: first })
      .expect(200)
      .expect({ version: 1 });
    await mine.get('/data').expect(200).expect({ version: 1, data: first });
    await theirs.get('/data').expect(200).expect({ version: 0, data: null });

    // A second device that hasn't seen version 1 can't save over it.
    const stale = await mine
      .put('/data')
      .send({ baseVersion: 0, data: empty })
      .expect(409);
    expect(stale.body.errorCode).toBe('version_conflict');

    const second = { ...first, fixedBudget: 500, deleted: { 7: 1 } };
    await mine
      .put('/data')
      .send({ baseVersion: 1, data: second })
      .expect(200)
      .expect({ version: 2 });
    await mine.put('/data').send({ baseVersion: 1, data: first }).expect(409);
    await mine.get('/data').expect(200).expect({ version: 2, data: second });

    await mine.put('/data').send({ baseVersion: 2, data: {} }).expect(400);
  });

  it("keeps each user's data apart", async () => {
    const mine = api(tokenFor(randomUUID()));
    const theirs = api(tokenFor(randomUUID()));

    const period = (
      await mine.post('/periods').send({ name: 'May', budget: 100 }).expect(201)
    ).body;
    expect(period).not.toHaveProperty('userId');
    const food = (await mine.post('/categories').send({ name: 'Food' })).body;
    const market = (
      await mine
        .post(`/categories/${food.id}/subcategories`)
        .send({ name: 'M' })
    ).body;
    const expense = (
      await mine
        .post(`/periods/${period.id}/expenses`)
        .send({ subcategoryId: market.id, title: 'Bread', amount: 5 })
        .expect(201)
    ).body;

    // Another user sees none of it, and can't reach it by id.
    expect((await theirs.get('/periods')).body).toEqual([]);
    expect((await theirs.get('/categories')).body).toEqual([]);
    await theirs.get(`/periods/${period.id}`).expect(404);
    await theirs.get(`/periods/${period.id}/summary`).expect(404);
    await theirs.get(`/periods/${period.id}/expenses`).expect(404);
    await theirs.patch(`/periods/${period.id}`).send({ budget: 1 }).expect(404);
    await theirs.post(`/periods/${period.id}/close`).expect(404);
    await theirs
      .patch(`/categories/${food.id}`)
      .send({ name: 'x' })
      .expect(404);
    await theirs.delete(`/categories/${food.id}`).expect(404);
    await theirs
      .post(`/categories/${food.id}/subcategories`)
      .send({ name: 'x' })
      .expect(404);
    await theirs
      .patch(`/subcategories/${market.id}`)
      .send({ name: 'x' })
      .expect(404);
    await theirs.delete(`/subcategories/${market.id}`).expect(404);
    await theirs.delete(`/expenses/${expense.id}`).expect(404);

    // They have their own open period and their own "Food".
    const other = (
      await theirs.post('/periods').send({ name: 'May', budget: 7 }).expect(201)
    ).body;
    await theirs.post('/categories').send({ name: 'Food' }).expect(201);
    // And can't file an expense under someone else's subcategory.
    await theirs
      .post(`/periods/${other.id}/expenses`)
      .send({ subcategoryId: market.id, title: 'x', amount: 5 })
      .expect(404);

    expect((await mine.get('/periods')).body).toHaveLength(1);
    expect(
      (await mine.get(`/periods/${period.id}/summary`)).body,
    ).toMatchObject({
      period: { spent: 5 },
      categories: [{ name: 'Food', spent: 5 }],
    });
  });

  it('runs a period from open to closed', async () => {
    const period = (
      await api()
        .post('/periods')
        .send({ name: 'December', budget: 10000 })
        .expect(201)
    ).body;
    expect(period).toMatchObject({ status: 'open', budget: 10000, spent: 0 });

    // Only one period is open at a time.
    await api().post('/periods').send({ name: 'Jan', budget: 1 }).expect(409);
    // Whole amounts only.
    await api().post('/periods').send({ name: 'x', budget: 10.5 }).expect(400);

    const home = (await api().post('/categories').send({ name: 'Home' })).body;
    await api().post('/categories').send({ name: 'Home' }).expect(409);
    const rent = (
      await api()
        .post(`/categories/${home.id}/subcategories`)
        .send({ name: 'Rent' })
        .expect(201)
    ).body;
    await api()
      .post('/categories/999/subcategories')
      .send({ name: 'x' })
      .expect(404);

    const expenses = `/periods/${period.id}/expenses`;
    for (let i = 1; i <= 7; i++) {
      await api()
        .post(expenses)
        .send({ subcategoryId: rent.id, title: `e${i}`, amount: 1000 * i })
        .expect(201);
    }
    await api()
      .post(expenses)
      .send({ subcategoryId: rent.id, title: 'x', amount: 0 })
      .expect(400);
    await api()
      .post(expenses)
      .send({ subcategoryId: 999, title: 'x', amount: 5 })
      .expect(404);

    const summary = (await api().get(`/periods/${period.id}/summary`)).body;
    expect(summary.period.spent).toBe(28000);
    expect(summary.categories).toEqual([
      { id: home.id, name: 'Home', spent: 28000 },
    ]);

    const detail = (
      await api().get(`/periods/${period.id}/categories/${home.id}`)
    ).body;
    expect(detail.expenseCount).toBe(7);
    expect(
      detail.recentExpenses.map((e: { title: string }) => e.title),
    ).toEqual(['e7', 'e6', 'e5', 'e4', 'e3']);
    expect(detail.subcategories).toEqual([
      { id: rent.id, name: 'Rent', spent: 28000 },
    ]);

    const page = (await api().get(`${expenses}?limit=3`)).body;
    expect(page.items).toHaveLength(3);
    const rest = (
      await api().get(`${expenses}?limit=10&before=${page.nextCursor}`)
    ).body;
    expect(rest.items).toHaveLength(4);
    expect(rest.nextCursor).toBeNull();

    // A subcategory or category with expenses can't be deleted.
    await api().delete(`/subcategories/${rent.id}`).expect(409);
    await api().delete(`/categories/${home.id}`).expect(409);

    await api()
      .patch(`/periods/${period.id}`)
      .send({ budget: 20000 })
      .expect(200);
    await api().post(`/periods/${period.id}/close`).expect(200);
    await api().post(`/periods/${period.id}/close`).expect(409);

    // A closed period is locked.
    await api()
      .post(expenses)
      .send({ subcategoryId: rent.id, title: 'late', amount: 5 })
      .expect(409);
    await api().delete(`/expenses/${page.items[0].id}`).expect(409);

    const reopened = (await api().post(`/periods/${period.id}/reopen`)).body;
    expect(reopened).toMatchObject({ status: 'open', budget: 20000 });
    await api().delete(`/expenses/${page.items[0].id}`).expect(204);
    expect((await api().get('/periods')).body[0].spent).toBe(21000);
  });
});
