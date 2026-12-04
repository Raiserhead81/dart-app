import { chromium } from "playwright";
const browser = await chromium.launch({ args: ["--mute-audio"] });
const ctx = await browser.newContext({ viewport: { width: 844, height: 390 } });
const page = await ctx.newPage();
await page.goto("https://dart.gemivo.de/", { waitUntil: "domcontentloaded" });
await page.fill("input[data-pi]", "Kay");
await page.getByRole("button", { name: /starten/i }).first().click();
await page.waitForSelector(".padkey", { timeout: 8000 });
await page.waitForTimeout(600);
await page.screenshot({ path: "/tmp/dart-sicht/08-landscape.png" });
const r = await page.evaluate(() => {
  const vg = document.querySelector(".view-game");
  const pad = document.querySelector(".pad");
  const sc = document.querySelector(".scorecards");
  return { vgDisplay: getComputedStyle(vg).display, vgW: Math.round(vg.getBoundingClientRect().width), padRight: Math.round(pad.getBoundingClientRect().right), scLeft: Math.round(sc.getBoundingClientRect().left), scRight: Math.round(sc.getBoundingClientRect().right) };
});
console.log(JSON.stringify(r));
await browser.close();
