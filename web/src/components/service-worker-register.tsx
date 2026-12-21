"use client";

import { useEffect } from "react";

// Registered in production builds only: in `next dev` a service worker caches
// assets that change on every edit and gets in the way of hot reloading.
export function ServiceWorkerRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (!("serviceWorker" in navigator)) return;

    navigator.serviceWorker
      .register("/sw.js", { scope: "/", updateViaCache: "none" })
      .catch((error) => console.error("Service worker registration failed", error));

    // Each time the app opens online, the pages and code it needs to open
    // offline are saved again: a new release replaces the old one's.
    void navigator.serviceWorker.ready.then((registration) => {
      if (navigator.onLine) registration.active?.postMessage("warm");
    });
  }, []);

  return null;
}
