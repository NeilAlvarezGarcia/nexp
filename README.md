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

In the browser's `localStorage`, on the device you use. It isn't synced between devices, and
clearing the site's data erases it.

The screens only talk to the `DataStore` interface in `web/src/lib/data/store.ts`:

- `local-store.ts`: the localStorage implementation in use
- `index.ts`: the one line that picks the implementation

To move to a database, write a `DataStore` that calls the API and export it from `index.ts`.
No screen changes.

## The API (not wired in yet)

`api/` has the same rules and the same response shapes as the store, on SQLite through
Drizzle. It runs on a local file by default, or on a hosted libSQL database (Turso) with
`DATABASE_URL` and `DATABASE_AUTH_TOKEN`.

```bash
npm run dev:api                  # http://localhost:3001, migrates data/app.db at startup
npm --prefix api run test:e2e    # the period, category and expense rules
npm --prefix api run db:generate # after changing api/src/db/schema.ts
```

## Deploying

`vercel.json` deploys the repository to Vercel as a project with services (a beta feature,
available on the free plan). For now it has one service, `web`, public at `/`. Leave the
project's Root Directory empty so Vercel reads that file. `web` needs no environment variables.

The `api` service is left out until the web app uses it. To add it later:

- add an `api` service (`"root": "api"`) and a rewrite from `/api/(.*)` to it, above the
  catch-all;
- give the API the same prefix (`app.setGlobalPrefix('api')` in `api/src/main.ts`), because
  Vercel passes the path on unchanged;
- point `DATABASE_URL` and `DATABASE_AUTH_TOKEN` at a hosted database (Turso): a local SQLite
  file doesn't last on Vercel;
- if the web server calls the API, declare a binding on `web`.

## PWA

The service worker is only registered in production builds (`npm run build`, then
`npm run start:web`). On a phone the site must be served over HTTPS.

- `web/src/app/manifest.ts`: the web app manifest
- `web/public/sw.js`: the service worker (bump `VERSION` when its caching rules change)
- `web/public/offline.html`: shown when a page is requested with no network
- `web/scripts/generate-icons.mjs`: regenerates the icons (`npm --prefix web run icons`)
