// Nexp service worker: what lets the app open and work with no network.
// - The app's pages and the files they load are kept on the device, both as
//   they are visited and ahead of time (see `warm`).
// - Pages: the saved copy at once, so the app doesn't open on a blank screen
//   while the network answers, and the network's copy saved behind it: a new
//   release shows up the next time the app opens.
// - The data Next fetches to move between pages: network first, and the saved
//   copy when the network doesn't answer.
// - Build assets and icons: saved copy first (their URLs change when they do).
// - The API is never cached: the app keeps its own data and syncs it.
// Bump VERSION to drop old caches after changing this file's caching rules.
const VERSION = "v5";
const CACHE = `n-exp-${VERSION}`;
const OFFLINE_URL = "/offline.html";
const PRECACHE = [OFFLINE_URL, "/icons/icon-192.png"];
// The pages a visit can start on. Saved ahead of time, with their assets.
const PAGES = [
  "/",
  "/history",
  "/categories",
  "/account",
  "/period",
  "/period/category",
  "/sign-in",
  "/sign-up",
  "/reset-password",
];
// How long a request waits for the network before its saved copy is used.
const PATIENCE = 4000;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(PRECACHE))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))),
      )
      .then(() => self.clients.claim()),
  );
});

const isAsset = (pathname) =>
  pathname.startsWith("/_next/static/") || pathname.startsWith("/icons/");

/** Fetches and saves a response. Assets are keyed without their query: their names say it all. */
async function save(request, response) {
  if (!response.ok || response.status === 206) return;
  const cache = await caches.open(CACHE);
  await cache.put(request, response);
}

/**
 * Saves the starting pages and every build asset they mention, so the app
 * opens offline even on pages and code this device never loaded while the
 * service worker was watching. Asked for by the page each time the app opens.
 */
async function warm() {
  const cache = await caches.open(CACHE);
  const assets = new Set();
  await Promise.all(
    PAGES.map(async (page) => {
      try {
        const response = await fetch(page, { credentials: "same-origin" });
        if (!response.ok || response.redirected) return;
        const html = await response.clone().text();
        await cache.put(page, response);
        for (const [asset] of html.matchAll(/\/_next\/static\/[^"'\\\s<>)]+/g)) assets.add(asset);
      } catch {
        // Offline, or the page failed: what is saved already stays.
      }
    }),
  );
  await Promise.all(
    [...assets].map(async (asset) => {
      try {
        if (await cache.match(asset, { ignoreSearch: true })) return;
        const response = await fetch(asset);
        if (!response.ok) return;
        // The fonts and images a stylesheet loads are part of the page too.
        if (asset.includes(".css")) {
          const css = await response.clone().text();
          await Promise.all(
            [...css.matchAll(/url\(["']?([^"')]+)["']?\)/g)]
              .map(([, url]) => new URL(url, new URL(asset, self.location.origin)))
              .filter((url) => url.origin === self.location.origin && isAsset(url.pathname))
              .map(async (url) => {
                if (await cache.match(url, { ignoreSearch: true })) return;
                const file = await fetch(url).catch(() => null);
                if (file?.ok) await cache.put(url, file);
              }),
          );
        }
        await cache.put(asset, response);
      } catch {
        // One asset less: it is saved when a page loads it.
      }
    }),
  );
}

self.addEventListener("message", (event) => {
  if (event.data === "warm") event.waitUntil(warm());
});

/** The network's answer, saved for later, or the saved one when it doesn't come in time. */
async function networkFirst(request, key = request) {
  const cache = await caches.open(CACHE);
  const fresh = fetch(request).then((response) => {
    if (response.ok && !response.redirected) void cache.put(key, response.clone());
    return response;
  });
  // Don't let a failed fetch reject unhandled once the saved copy was used.
  fresh.catch(() => {});
  const saved = await cache.match(key);
  if (!saved) return fresh;
  const late = new Promise((resolve) => setTimeout(resolve, PATIENCE, null));
  try {
    return (await Promise.race([fresh, late])) ?? saved;
  } catch {
    return saved;
  }
}

/** The saved page at once, refreshed behind it for next time; the network's when none is saved. */
async function savedFirst(event, key) {
  const cache = await caches.open(CACHE);
  const saved = await cache.match(key);
  if (!saved) return networkFirst(event.request, key);
  event.waitUntil(
    fetch(event.request)
      .then((response) => {
        if (response.ok && !response.redirected) return cache.put(key, response);
      })
      .catch(() => {}),
  );
  return saved;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/")) return;

  if (isAsset(url.pathname)) {
    event.respondWith(
      caches.match(request, { ignoreSearch: true }).then(
        (cached) =>
          cached ??
          fetch(request).then((response) => {
            void save(request, response.clone());
            return response;
          }),
      ),
    );
    return;
  }

  if (request.mode === "navigate") {
    // A page is the same whatever its query says: one copy per path.
    event.respondWith(
      savedFirst(event, url.pathname).catch(async () => {
        // Never opened on this device: start from Home, which always is.
        if (url.pathname !== "/" && (await caches.match("/"))) {
          return Response.redirect("/", 302);
        }
        return (await caches.match(OFFLINE_URL)) ?? Response.error();
      }),
    );
    return;
  }

  // What Next fetches to move between pages, and the manifest and icons.
  event.respondWith(networkFirst(request));
});
