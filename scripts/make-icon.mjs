// App-Symbol DartPro: Vektor-Dartboard -> PNG in allen Groessen (Web + Android-Launcher).
// Run: node scripts/make-icon.mjs   (schreibt public/icons/, store-android/app/src/main/res/mipmap-*/)
import { chromium } from "playwright";
import { mkdirSync, writeFileSync, copyFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const CREAM = "#efe6d0", BLACK = "#161c18", RED = "#c8462f", GREEN = "#2f7d4f", WIRE = "#0b110d", BULL = "#b8352a";

// Massstabsgetreu (Doppelring 162-170 von 225,5): Radien relativ zur Board-Grundfläche R=170.
const R = { board: 170, dblOut: 170, dblIn: 162, tplOut: 107, tplIn: 99, outerBull: 15.9, bull: 6.35 };
const rad = (d) => ((d - 90) * Math.PI) / 180;
const pt = (r, deg) => [r * Math.cos(rad(deg)), r * Math.sin(rad(deg))];
// Keil von a bis b zwischen r0 und r1
const wedge = (r0, r1, a, b) => {
  const [x0, y0] = pt(r1, a), [x1, y1] = pt(r1, b), [x2, y2] = pt(r0, b), [x3, y3] = pt(r0, a);
  const large = b - a > 180 ? 1 : 0;
  return `M${x0} ${y0}A${r1} ${r1} 0 ${large} 1 ${x1} ${y1}L${x2} ${y2}A${r0} ${r0} 0 ${large} 0 ${x3} ${y3}Z`;
};
const ORDER = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];

function board(size, fill) {
  // size: Kantenlaenge, fill: Anteil der Fläche fuer das Board (maskable 0.6, sonst 0.92)
  const R0 = 256 * fill;
  const k = R0 / R.board;
  const c = 256;
  let inner = "", outer = "", numbers = "", wires = "";
  ORDER.forEach((n, i) => {
    const a = i * 18 - 99, b = a + 18, dark = n % 2 === 0;
    const col = dark ? BLACK : CREAM, ring = n % 2 === 0 ? RED : GREEN;
    inner += `<path d="${wedge(R.tplIn * k, R.tplOut * k, a, b)}" fill="${ring}"/>`;
    inner += `<path d="${wedge(R.outerBull * k, R.tplIn * k, a, b)}" fill="${col}"/>`;
    inner += `<path d="${wedge(R.tplOut * k, R.dblIn * k, a, b)}" fill="${col}"/>`;
    outer += `<path d="${wedge(R.dblIn * k, R.dblOut * k, a, b)}" fill="${ring}"/>`;
    const [x1, y1] = pt(R.outerBull * k, a), [x2, y2] = pt(R.dblIn * k, a);
    wires += `<path d="M${x1} ${y1}L${x2} ${y2}" stroke="${WIRE}" stroke-width="${1.7 * k}" stroke-linecap="round"/>`;
    // Ziffern im Rand (Draht-Silhouette, wie beim echten Board)
    const [nx, ny] = pt(R.dblOut * k + 24 * k, a + 9);
    numbers += `<text x="${nx}" y="${ny}" font-family="Helvetica,Arial,sans-serif" font-weight="600" font-size="${22 * k}" fill="#c9ab72" text-anchor="middle" dominant-baseline="central" transform="rotate(${a + 99} ${nx} ${ny})">${n}</text>`;
  });
  for (const r of [R.dblIn, R.tplOut, R.tplIn, R.outerBull]) wires += `<circle r="${r * k}" fill="none" stroke="${WIRE}" stroke-width="${1.7 * k}"/>`;
  return `<g transform="translate(${c} ${c})">
    <circle r="${R0 + 27 * k}" fill="#0a100c"/>
    <circle r="${R0 + 12 * k}" fill="none" stroke="#c9ab72" stroke-width="${2 * k}" opacity=".55"/>
    ${inner}${outer}
    <circle r="${R.outerBull * k}" fill="${GREEN}"/><circle r="${R.bull * k}" fill="${BULL}"/>${wires}
    <circle r="${R.bull * k}" fill="none" stroke="${WIRE}" stroke-width="${1.4 * k}"/>
    <circle r="${R0}" fill="none" stroke="${WIRE}" stroke-width="${9 * k}"/>
    <circle r="${R0 + 16 * k}" fill="none" stroke="${WIRE}" stroke-width="${4 * k}"/>
    ${numbers}
    <circle r="${R0}" fill="url(#shade)"/>
  </g>`;
}
const svg = (px, fill) => `<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${px}" viewBox="0 0 512 512">
<defs><radialGradient id="shade" cx=".38" cy=".32" r=".85"><stop offset="0" stop-color="#fff" stop-opacity=".16"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".38"/></radialGradient></defs>
<rect width="512" height="512" fill="#0c1712"/>${board(px, fill)}</svg>`;

const browser = await chromium.launch();
const page = await browser.newPage({ deviceScaleFactor: 1 });
async function png(px, fill, file) {
  await page.setViewportSize({ width: px, height: px });
  await page.setContent(`<style>html,body{margin:0}</style>${svg(px, fill)}`);
  mkdirSync(dirname(file), { recursive: true });
  await page.screenshot({ path: file });
  console.log("OK", file.replace(root + "/", ""));
}
const pub = (f) => join(root, "public", "icons", f);
await png(512, 0.86, pub("icon-512.png"));
await png(192, 0.86, pub("icon-192.png"));
await png(180, 0.86, pub("apple-touch-icon.png"));
await png(512, 0.58, pub("maskable-512.png"));
const res = (d, f) => join(root, "store-android", "app", "src", "main", "res", d, f);
for (const [d, px] of [["mipmap-mdpi", 48], ["mipmap-hdpi", 72], ["mipmap-xhdpi", 96], ["mipmap-xxhdpi", 144], ["mipmap-xxxhdpi", 192]]) {
  await png(px, 0.86, res(d, "ic_launcher.png"));
  if (existsSync(res(d, "ic_launcher_round.png"))) copyFileSync(res(d, "ic_launcher.png"), res(d, "ic_launcher_round.png"));
}
await browser.close();
