# Nexp

Expense tracker in Colombian pesos (COP), built for a phone. `web/` is a Next.js PWA and
holds the whole app today. `api/` is a NestJS API that is ready but not used yet.

## What v1 does

- **Months**: open a month of the current year with a budget, edit its budget, close it,
  reopen it. One month is open at a time, and a closed month's expenses are locked. Only the
  latest month can be reopened, and only while none is open. A closed month's budget can't
  be changed. (The code
  calls a month a "period".)
- **Categories and subcategories**: create, rename, delete. A subcategory always belongs to a
  category, and one that has expenses can't be deleted.
- **Category budgets**: a category can have an optional budget per month. With one, the
  app shows spent vs. remaining and a status: on track, almost used up (from 80%), or over.
  Adding an expense that puts a category over its budget shows a pop-up reminder.
- **Category colors**: each category has a color (assigned when created; change it by editing the category on
  Categories). No two categories share a color while free ones are left. The budget bar on Home is split into one segment per category in its color.
- **Expenses**: added and edited in a pop-up: pick a subcategory, a title, an amount and a date
  (today by default). Lists show the latest day first. Amounts are whole pesos, shown as
  `$1,000`.
- **Screens**: Home shows the open month and its categories. History shows one year at a time (arrows move between years, never into the future): what was spent over what was budgeted, and what each category took, followed by that year's closed months. A past year without closed months says so.
  A category shows what was spent in its subcategories and lists its expenses for the month,
  where they are edited and deleted.

## Run it

```bash
npm run dev:web   # http://localhost:3000
```

## Where the data lives

On the device first, so the app works offline: in the browser's `localStorage`, one document
per account. Signed in, that document syncs with the account's copy in the database, so every
device shows the same data.

The screens only talk to the `DataStore` interface in `web/src/lib/data/store.ts`:

- `local-store.ts`: the implementation, on the device's document
- `local-db.ts`: where the document is kept, and what is waiting to sync
- `merge.ts`: how two copies of the document become one
- `sync.ts`: merges the device's copy with the account's and saves the result to both

A sync runs when the app opens, when it comes back online or to the front, and a moment after
every change. Each row carries when it last changed and a deleted row leaves its id behind, so
the later change wins row by row. The API keeps the document whole (`GET` and `PUT /api/data`,
table `user_data`) with a version that grows on every save: a device saves over the version it
merged from, and merges again when another device got there first.

Data a device had before its account synced becomes the account's when the account has none.
When it already has some, the device shows the account's and what it had is set aside.

## Signing in

The web app talks to the API only. The API keeps accounts in Supabase Auth and is the one
that calls it: `POST /api/auth/sign-up`, `sign-in`, `refresh`, `sign-out`, `reset-password`
and `update-password`. The browser keeps the session the API hands back
(`web/src/lib/auth/session.ts`) and sends its access token on every call
(`web/src/lib/api.ts`, which also renews it).

The pages are `/sign-in`, `/sign-up`, `/reset-password` and `/update-password`. Signed out,
every other screen leads to `/sign-in`. The links in Supabase's confirmation and reset
emails come back to the app with the session in the URL, which the app picks up.

`NEXT_PUBLIC_API_URL` in `web/.env.local` is the API's address (`web/.env.example`).
Without it the app runs with no sign-in at all. In the Supabase dashboard, add the site's
address to Authentication > URL Configuration, or the email links won't come back to it.

## The API

`api/` runs on the Supabase project's Postgres through Drizzle. Every route but the
sign-in ones and `/api/health` needs `Authorization: Bearer <access token>`, checked against
the project's public signing keys. Each user has their own months, categories and expenses.

Copy `api/.env.example` to `api/.env` and fill in `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`
and `DATABASE_URL`.

```bash
npm --prefix api run db:migrate  # creates the tables in Supabase; run after every schema change
npm run dev:api                  # http://localhost:3001/api
npm --prefix api run test:e2e    # the rules, on an in-memory Postgres: needs no Supabase
npm --prefix api run db:generate # after changing api/src/db/schema.ts
```

The tables have row level security on and no policies, so Supabase's own Data API can't
reach them: only this API does.

The web app doesn't use the period, category and expense routes: it syncs its whole document
through `/api/data` (see "Where the data lives"). Those routes have no category budgets or
colors, expense dates, expense editing or month deleting.

## Deploying

`vercel.json` deploys the repository to Vercel as one project with two services (a beta
feature): `web` at `/` and `api` at `/api`. Leave the project's Root Directory empty so
Vercel reads that file. The API's routes carry the `/api` prefix themselves
(`app.setGlobalPrefix('api')`), because Vercel passes the path on unchanged.

Environment variables are the project's, shared by both services:

- `NEXT_PUBLIC_API_URL`: `/api`
- `WEB_ORIGIN`: the site's address, e.g. `https://nexp.vercel.app`
- `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`
- `DATABASE_URL`: the transaction pooler (port 6543)

## PWA

The service worker (`web/public/sw.js`) is only registered in production builds
(`npm run build`, then `npm run start:web`). On a phone the site must be served over HTTPS.

It keeps the app's pages and the files they load on the device, so the app opens and works
with no network: each time the app opens online it saves them again, and a page asks the
network first and falls back to its saved copy. The API is never cached; the data is the
app's own copy, synced as described above.

A period's page and a category's keep their ids in the URL's fragment (`/period#12`,
`/period/category#12-5`), so each is one page whatever the ids, and opens offline for a
month created a minute ago. Bump `VERSION` in `sw.js` after changing its caching rules.

- `web/src/app/manifest.ts`: the web app manifest
- `web/public/sw.js`: the service worker (bump `VERSION` when its caching rules change)
- `web/public/offline.html`: shown when a page is requested with no network
- `web/scripts/generate-icons.mjs`: regenerates the icons (`npm --prefix web run icons`)
