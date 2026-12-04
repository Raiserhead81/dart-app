import { chromium } from "playwright";
const browser = await chromium.launch({ args: ["--mute-audio"] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
const page = await ctx.newPage();
await page.goto("https://dart.gemivo.de/", { waitUntil: "domcontentloaded" });
await page.fill("input[data-pi]", "Kay");
await page.getByRole("button", { name: /starten/i }).first().click();
await page.waitForSelector(".padkey", { timeout: 8000 });
await page.waitForTimeout(500);
const r = await page.evaluate(() => {
  const W = window.innerWidth, out = { W, scrollW: document.documentElement.scrollWidth, boxes: {} };
  for (const sel of [".glabel", ".gtop", ".padmode", ".padspecial .padkey", ".padgrid .padkey", ".sc-rest", ".scorecard"]) {
    const el = document.querySelector(sel);
    if (el) { const b = el.getBoundingClientRect(); out.boxes[sel] = "w=" + Math.round(b.width) + " right=" + Math.round(b.right) + " (Rand-" + Math.round(W - b.right) + "px Luft)"; }
  }
  out.padmodeTexte = [...document.querySelectorAll(".padmode")].map(e => e.textContent.trim()).join("|");
  return out;
});
console.log(JSON.stringify(r, null, 1));
await browser.close();
