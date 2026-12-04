import { chromium } from "playwright";
const browser = await chromium.launch({ args: ["--mute-audio"] });
const ctx = await browser.newContext({ viewport: { width: 844, height: 390 } });
const page = await ctx.newPage();
await page.goto("https://dart.gemivo.de/", { waitUntil: "domcontentloaded" });
await page.fill("input[data-pi]", "Kay");
await page.getByRole("button", { name: /starten/i }).first().click();
await page.waitForSelector(".padkey", { timeout: 8000 });
const r = await page.evaluate(() => {
  const boxes = {};
  for (const sel of [".view", ".view-game", ".scorecards", ".scorecard", ".pad", ".padgrid", ".gtop"]) {
    const el = document.querySelector(sel);
    if (el) { const b = el.getBoundingClientRect(); boxes[sel] = "l=" + Math.round(b.left) + " w=" + Math.round(b.width) + " r=" + Math.round(b.right); }
  }
  const vg = document.querySelector(".view-game");
  const cs = getComputedStyle(vg);
  return { boxes, display: cs.display, cols: cs.gridTemplateColumns, pad: cs.padding, w: window.innerWidth };
});
console.log(JSON.stringify(r, null, 1));
await browser.close();
