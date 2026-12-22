import devices from "./splash-devices.json";

/**
 * The screens iOS shows while the installed app starts: the logo on the app's
 * background, light or dark. iOS only uses an image whose size is exactly the
 * screen's, so there is one per iPhone screen size in `splash-devices.json`, drawn by
 * `npm run icons`. Without them the app opens on a blank black screen.
 */
export const startupImages = devices.flatMap(({ width, height, ratio }) =>
  (["light", "dark"] as const).map((scheme) => ({
    url: `/splash/${width * ratio}x${height * ratio}-${scheme}.png`,
    media: [
      `(device-width: ${width}px)`,
      `(device-height: ${height}px)`,
      `(-webkit-device-pixel-ratio: ${ratio})`,
      "(orientation: portrait)",
      `(prefers-color-scheme: ${scheme})`,
    ].join(" and "),
  })),
);
