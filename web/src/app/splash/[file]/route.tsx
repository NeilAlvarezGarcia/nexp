import { ImageResponse } from "next/og";

// The logo's tile is 96 CSS pixels wide, as it is drawn in `scripts/generate-icons.mjs`.
const LOGO = 96;
const NAME = /^(\d{3,4})x(\d{3,4})x([1-3])-(light|dark)\.png$/;
const SCHEMES = {
  light: { background: "#fbfbfc", tile: "#37102b", bars: "#ffffff" },
  // In the dark the background is the tile's own plum: only the bars show.
  dark: { background: "#37102b", tile: "#37102b", bars: "#fbfbfc" },
};

/**
 * A startup screen for iOS: the logo in the middle of the app's background,
 * at `/splash/<width>x<height>x<pixel ratio>-<light|dark>.png`. iOS only uses
 * an image of exactly the screen's size, and the sizes are many (every model,
 * and again with Display Zoom), so each is drawn when a device asks for its
 * own: see `StartupImages`.
 */
export async function GET(_request: Request, { params }: RouteContext<"/splash/[file]">) {
  const { file } = await params;
  const match = NAME.exec(file);
  if (!match) return new Response(null, { status: 404 });
  const [width, height, ratio] = match.slice(1, 4).map(Number);
  if (Math.min(width, height) < 320 || Math.max(width, height) > 3000) {
    return new Response(null, { status: 404 });
  }
  const { background, tile, bars } = SCHEMES[match[4] as keyof typeof SCHEMES];
  const side = LOGO * ratio;
  console.log(`startup screen ${file}`);

  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background,
      }}
    >
      <svg width={side} height={side} viewBox="0 0 512 512">
        <rect width="512" height="512" rx="112" fill={tile} />
        <rect x="136" y="272" width="64" height="112" rx="14" fill={bars} />
        <rect x="224" y="208" width="64" height="176" rx="14" fill={bars} />
        <rect x="312" y="128" width="64" height="256" rx="14" fill={bars} />
      </svg>
    </div>,
    {
      width,
      height,
      headers: { "Cache-Control": "public, max-age=31536000, immutable" },
    },
  );
}
