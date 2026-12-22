"use client";

import { useEffect } from "react";

/**
 * Tells iOS what to show while the installed app starts: the logo on the
 * app's background (see `app/splash/[file]/route.tsx`). iOS reads these tags
 * when the app is added to the home screen and only uses an image of exactly
 * the screen's size, so they are written here, from the size of this screen.
 * Without one the app opens on a blank black screen.
 */
export function StartupImages() {
  useEffect(() => {
    const ratio = Math.round(window.devicePixelRatio);
    const short = Math.min(screen.width, screen.height) * ratio;
    const long = Math.max(screen.width, screen.height) * ratio;
    const links = (["portrait", "landscape"] as const).flatMap((orientation) =>
      (["light", "dark"] as const).map((scheme) => {
        const size = orientation === "portrait" ? `${short}x${long}` : `${long}x${short}`;
        const link = document.createElement("link");
        link.rel = "apple-touch-startup-image";
        link.href = `/splash/${size}x${ratio}-${scheme}.png`;
        link.media = `(orientation: ${orientation}) and (prefers-color-scheme: ${scheme})`;
        return link;
      }),
    );
    document.head.append(...links);
    return () => links.forEach((link) => link.remove());
  }, []);
  return null;
}
