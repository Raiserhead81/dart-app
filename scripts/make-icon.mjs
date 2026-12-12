// App-Symbol DartPro: Turnier-Dartboard (20 exakt auf 12 Uhr) mit Stahl-Dart (rote Flights) im Bullseye -> PNG (Web + Android).
// 13.12.2026 (KAY): DartsWorld-Familie: Anthrazit, Stahlring, roter Akzent, kein Gruen/Gold mehr.
// 11.12.2026 (Claude/Opus): Dart kompakter+steiler (verdeckt keine Ziffer), Zahlen kontraststark+lesbar,
//   mehr Tiefe (Bull-Glow, Vignette, staerkeres Studio-Highlight), numRadius 183.
// Run: node scripts/make-icon.mjs
import { chromium } from "playwright";
import { mkdirSync, copyFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const CREAM = "#f3ead1";
const BLACK = "#15181a";
const RED = "#cc3b28";
const GREEN = "#1f8048";
const BULL_RED = "#c92b20";
const WIRE = "#0a0b0c";
const WIRE_HI = "rgba(235,238,240,0.30)";

const R = {
  outerRing: 214,
  goldRim: 207,
  numRadius: 183,
  dblOut: 162,
  dblIn: 145,
  tplOut: 103,
  tplIn: 88,
  outerBull: 22,
  bull: 10.5,
};

const ORDER = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];
const rad = (d) => ((d - 90) * Math.PI) / 180;
const pt = (r, deg) => [+(r * Math.cos(rad(deg))).toFixed(2), +(r * Math.sin(rad(deg))).toFixed(2)];
const wedge = (r0, r1, a, b) => {
  const [x0, y0] = pt(r1, a), [x1, y1] = pt(r1, b);
  const [x2, y2] = pt(r0, b), [x3, y3] = pt(r0, a);
  return `M${x0} ${y0}A${r1} ${r1} 0 0 1 ${x1} ${y1}L${x2} ${y2}A${r0} ${r0} 0 0 0 ${x3} ${y3}Z`;
};

function boardSvg(px, scale = 1, withDart = true) {
  let segs = "", rings = "", wires = "", wireHi = "", numbers = "";
  ORDER.forEach((n, i) => {
    const a = i * 18 - 9;
    const b = a + 18;
    const isEven = i % 2 === 0;
    const bodyCol = isEven ? BLACK : CREAM;
    const ringCol = isEven ? RED : GREEN;

    segs += `<path d="${wedge(R.outerBull, R.tplIn, a, b)}" fill="${bodyCol}"/>`;
    segs += `<path d="${wedge(R.tplOut, R.dblIn, a, b)}" fill="${bodyCol}"/>`;
    rings += `<path d="${wedge(R.tplIn, R.tplOut, a, b)}" fill="${ringCol}"/>`;
    rings += `<path d="${wedge(R.dblIn, R.dblOut, a, b)}" fill="${ringCol}"/>`;

    const [x1, y1] = pt(R.outerBull, a), [x2, y2] = pt(R.dblOut, a);
    wires += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${WIRE}" stroke-width="2.0"/>`;
    wireHi += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${WIRE_HI}" stroke-width="0.65"/>`;

    const [nx, ny] = pt(R.numRadius, i * 18);
    const numCol = n === 20 ? "#ffffff" : "#eceeef";
    numbers += `<text x="${nx}" y="${ny}" font-family="-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif" font-weight="800" font-size="24.5" fill="${numCol}" stroke="#0b0c0d" stroke-width="0.6" paint-order="stroke" text-anchor="middle" dominant-baseline="central">${n}</text>`;
  });

  for (const r of [R.dblOut, R.dblIn, R.tplOut, R.tplIn, R.outerBull]) {
    wires += `<circle r="${r}" fill="none" stroke="${WIRE}" stroke-width="${r === R.dblOut ? 2.8 : 2.0}"/>`;
    wireHi += `<circle r="${r}" fill="none" stroke="${WIRE_HI}" stroke-width="0.65"/>`;
  }

  // Kompakter, steiler goldener Dartpfeil ins Bullseye (Flight endet im Doppelring, verdeckt keine Ziffer)
  const dart = withDart ? `
    <g filter="url(#dartShadow)">
      <ellipse cx="40" cy="21" rx="46" ry="7" transform="rotate(10 40 21)" fill="#000" opacity="0.30" filter="url(#softBlur)"/>
      <g transform="rotate(-52) scale(0.80)">
        <polygon points="0,0 22,-2.2 22,2.2" fill="url(#steel)"/>
        <path d="M20,-3.2 L38,-7.4 L84,-5.4 L92,-3.2 L92,3.2 L84,5.4 L38,7.4 L20,3.2 Z" fill="url(#goldBarrel)" stroke="#3e4246" stroke-width="0.9"/>
        <g stroke="#4a4f54" stroke-width="1.3" opacity="0.72">
          <line x1="44" y1="-6.8" x2="44" y2="6.8"/>
          <line x1="52" y1="-6.5" x2="52" y2="6.5"/>
          <line x1="60" y1="-6.2" x2="60" y2="6.2"/>
          <line x1="68" y1="-5.9" x2="68" y2="5.9"/>
          <line x1="76" y1="-5.6" x2="76" y2="5.6"/>
        </g>
        <line x1="26" y1="-2.2" x2="86" y2="-2.2" stroke="#ffffff" stroke-width="1.4" opacity="0.78" stroke-linecap="round"/>
        <polygon points="91,-3.0 124,-2.2 124,2.2 91,3.0" fill="#1a1d20" stroke="#8d9297" stroke-width="0.8"/>
        <path d="M114,-2.2 L134,-24 L172,-20 L160,-2.2 Z" fill="url(#flightTop)" stroke="#6e1f1f" stroke-width="1.1"/>
        <path d="M114,2.2 L134,24 L172,20 L160,2.2 Z" fill="url(#flightBot)" stroke="#5a1a1a" stroke-width="1.1"/>
        <line x1="112" y1="0" x2="167" y2="0" stroke="#ffd6d6" stroke-width="2.0" stroke-linecap="round"/>
      </g>
      <circle cx="0" cy="0" r="3.4" fill="#ffffff" opacity="0.9"/>
    </g>` : "";

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${px}" viewBox="0 0 512 512">
  <defs>
    <radialGradient id="bg" cx="42%" cy="30%" r="80%">
      <stop offset="0%" stop-color="#3a3f44"/><stop offset="50%" stop-color="#1d2124"/><stop offset="100%" stop-color="#0b0d0e"/>
    </radialGradient>
    <radialGradient id="bullGlow" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#ff8a8a" stop-opacity="0.45"/><stop offset="38%" stop-color="#c94343" stop-opacity="0.14"/><stop offset="100%" stop-color="#c94343" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="goldAura" cx="50%" cy="50%" r="50%">
      <stop offset="66%" stop-color="#ffffff" stop-opacity="0.14"/><stop offset="86%" stop-color="#ffffff" stop-opacity="0.04"/><stop offset="100%" stop-color="#ffffff" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="rimGrad" cx="30%" cy="20%" r="82%">
      <stop offset="0%" stop-color="#2e3236"/><stop offset="56%" stop-color="#111315"/><stop offset="100%" stop-color="#060708"/>
    </radialGradient>
    <linearGradient id="goldRingOuter" x1="10%" y1="6%" x2="90%" y2="94%">
      <stop offset="0%" stop-color="#ffffff"/><stop offset="28%" stop-color="#d9dde0"/><stop offset="62%" stop-color="#9aa0a5"/><stop offset="100%" stop-color="#5c6166"/>
    </linearGradient>
    <linearGradient id="goldRingInner" x1="88%" y1="92%" x2="12%" y2="8%">
      <stop offset="0%" stop-color="#eef0f2"/><stop offset="50%" stop-color="#83898e"/><stop offset="100%" stop-color="#45494d"/>
    </linearGradient>
    <radialGradient id="studioLight" cx="33%" cy="22%" r="80%">
      <stop offset="0%" stop-color="#ffffff" stop-opacity="0.26"/><stop offset="42%" stop-color="#ffffff" stop-opacity="0"/><stop offset="100%" stop-color="#000000" stop-opacity="0.40"/>
    </radialGradient>
    <radialGradient id="vignette" cx="50%" cy="46%" r="62%">
      <stop offset="60%" stop-color="#000000" stop-opacity="0"/><stop offset="100%" stop-color="#000000" stop-opacity="0.46"/>
    </radialGradient>
    <linearGradient id="steel" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#f0f2f0"/><stop offset="50%" stop-color="#9ca39d"/><stop offset="100%" stop-color="#4e5650"/>
    </linearGradient>
    <linearGradient id="goldBarrel" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#ffffff"/><stop offset="35%" stop-color="#d3d7da"/><stop offset="72%" stop-color="#8e949a"/><stop offset="100%" stop-color="#50555a"/>
    </linearGradient>
    <linearGradient id="flightTop" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#f07a7a"/><stop offset="55%" stop-color="#d44a4a"/><stop offset="100%" stop-color="#a83232"/>
    </linearGradient>
    <linearGradient id="flightBot" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#b83a3a"/><stop offset="100%" stop-color="#7a2424"/>
    </linearGradient>
    <filter id="drop" x="-18%" y="-18%" width="136%" height="136%"><feDropShadow dx="0" dy="14" stdDeviation="16" flood-color="#000000" flood-opacity="0.68"/></filter>
    <filter id="dartShadow" x="-25%" y="-25%" width="160%" height="160%"><feDropShadow dx="9" dy="17" stdDeviation="8" flood-color="#000000" flood-opacity="0.66"/></filter>
    <filter id="softBlur" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="4"/></filter>
  </defs>
  <rect width="512" height="512" fill="url(#bg)"/>
  <circle cx="256" cy="256" r="${Math.round(248 * scale)}" fill="url(#goldAura)"/>
  <g transform="translate(256 256) scale(${scale})">
    <circle r="${R.outerRing}" fill="url(#rimGrad)" filter="url(#drop)"/>
    <circle r="${R.goldRim + 2}" fill="none" stroke="url(#goldRingOuter)" stroke-width="5.5"/>
    <circle r="${R.goldRim - 2.5}" fill="none" stroke="url(#goldRingInner)" stroke-width="2.0" opacity="0.85"/>
    <circle r="${R.dblOut + 4}" fill="none" stroke="#c8ccd0" stroke-width="1.4" opacity="0.45"/>
    <circle r="${R.outerBull + 40}" fill="url(#bullGlow)"/>
    ${segs}
    ${rings}
    <circle r="${R.outerBull}" fill="${GREEN}"/>
    <circle r="${R.bull}" fill="${BULL_RED}"/>
    ${wires}
    ${wireHi}
    <circle r="${R.outerBull}" fill="none" stroke="url(#goldRingOuter)" stroke-width="1.6" opacity="0.85"/>
    <circle r="${R.bull}" fill="none" stroke="${WIRE}" stroke-width="1.8"/>
    <circle r="${R.bull}" fill="none" stroke="#ffffff" stroke-width="1.2" opacity="0.8"/>
    <circle r="${R.dblOut}" fill="url(#studioLight)"/>
    ${numbers}
    ${dart}
  </g>
  <rect width="512" height="512" fill="url(#vignette)"/>
</svg>`;
}

const browser = await chromium.launch(process.env.DARTPRO_BROWSER === "chromium" ? {} : { channel: "chrome" });
const page = await browser.newPage({ deviceScaleFactor: 1 });
async function png(px, scale, file, withDart = true) {
  await page.setViewportSize({ width: px, height: px });
  await page.setContent(`<style>html,body{margin:0;overflow:hidden}</style>${boardSvg(px, scale, withDart)}`);
  mkdirSync(dirname(file), { recursive: true });
  await page.screenshot({ path: file, omitBackground: true });
  console.log("OK", file.replace(root + "/", ""));
}

const pub = (f) => join(root, "public", "icons", f);
await png(512, 1.0, pub("icon-512.png"), true);
await png(192, 1.0, pub("icon-192.png"), true);
await png(180, 1.0, pub("apple-touch-icon.png"), true);
await png(512, 0.78, pub("maskable-512.png"), true);
await png(512, 1.0, pub("board-stage.png"), false);

const res = (d, f) => join(root, "store-android", "app", "src", "main", "res", d, f);
for (const [d, px] of [
  ["mipmap-mdpi", 48],
  ["mipmap-hdpi", 72],
  ["mipmap-xhdpi", 96],
  ["mipmap-xxhdpi", 144],
  ["mipmap-xxxhdpi", 192],
]) {
  await png(px, 0.98, res(d, "ic_launcher.png"), true);
  if (existsSync(res(d, "ic_launcher_round.png"))) {
    copyFileSync(res(d, "ic_launcher.png"), res(d, "ic_launcher_round.png"));
  }
}
await browser.close();
