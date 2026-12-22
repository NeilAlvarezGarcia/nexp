// Regenerates the PWA icons from the shapes below: `npm run icons`
import sharp from "sharp";
import { mkdir } from "node:fs/promises";

const BG = "#37102b";
const root = new URL("../", import.meta.url);

// Three ascending bars. `scale` shrinks the mark for maskable safe zones.
const mark = (scale) => `
  <g transform="translate(256 256) scale(${scale}) translate(-256 -256)" fill="#ffffff">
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
