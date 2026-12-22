// Regenerates the PWA icons and the iOS startup screens from the shapes below: `npm run icons`
import sharp from "sharp";
import { mkdir, readFile, rm } from "node:fs/promises";

const BG = "#37102b";
const root = new URL("../", import.meta.url);

// Three ascending bars. `scale` shrinks the mark for maskable safe zones.
const mark = (scale, fill = "#ffffff") => `
  <g transform="translate(256 256) scale(${scale}) translate(-256 -256)" fill="${fill}">
    <rect x="136" y="272" width="64" height="112" rx="14"/>
    <rect x="224" y="208" width="64" height="176" rx="14"/>
    <rect x="312" y="128" width="64" height="256" rx="14"/>
  </g>`;

const svg = ({ radius, scale }) =>
  Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
      <rect width="512" height="512" rx="${radius}" fill="${BG}"/>${mark(scale)}
    </svg>`,
  );

const rounded = svg({ radius: 112, scale: 1 });
const fullBleed = svg({ radius: 0, scale: 0.72 });

const out = [
  [rounded, 192, "public/icons/icon-192.png"],
  [rounded, 512, "public/icons/icon-512.png"],
  [fullBleed, 512, "public/icons/icon-maskable-512.png"],
  [rounded, 64, "src/app/icon.png"],
  [svg({ radius: 0, scale: 0.85 }), 180, "src/app/apple-icon.png"],
];

await mkdir(new URL("public/icons/", root), { recursive: true });
for (const [source, size, path] of out) {
  await sharp(source, { density: 300 }).resize(size, size).png().toFile(new URL(path, root).pathname);
  console.log(`${path} (${size}x${size})`);
}

// The startup screens: the logo in the middle of the app's background, one per
// screen size and color scheme (see `src/lib/splash.ts`). In the dark the
// background is the logo's own plum, so only its bars show.
const SCHEMES = {
  light: { background: "#fbfbfc", logo: rounded },
  dark: {
    background: BG,
    logo: Buffer.from(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">${mark(1, "#fbfbfc")}</svg>`,
    ),
  },
};
const LOGO = 96; // CSS pixels

const devices = JSON.parse(await readFile(new URL("src/lib/splash-devices.json", root), "utf8"));
const sizes = new Map();
for (const { width, height, ratio } of devices) {
  sizes.set(`${width * ratio}x${height * ratio}`, { width: width * ratio, height: height * ratio, ratio });
}

await rm(new URL("public/splash/", root), { recursive: true, force: true });
await mkdir(new URL("public/splash/", root), { recursive: true });
for (const [name, { width, height, ratio }] of sizes) {
  for (const [scheme, { background, logo }] of Object.entries(SCHEMES)) {
    const side = LOGO * ratio;
    const input = await sharp(logo, { density: 300 }).resize(side, side).png().toBuffer();
    await sharp({ create: { width, height, channels: 3, background } })
      .composite([{ input }])
      .png({ palette: true })
      .toFile(new URL(`public/splash/${name}-${scheme}.png`, root).pathname);
  }
}
console.log(`public/splash/ (${sizes.size * 2} startup screens)`);
