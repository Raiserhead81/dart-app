import { chromium } from "playwright";
const browser = await chromium.launch({ args: ["--mute-audio", "--autoplay-policy=no-user-gesture-required"] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
const page = await ctx.newPage();
const callerUrls = [];
page.on("request", r => { if (r.url().includes("/caller/")) callerUrls.push(r.url().split("/caller/")[1]); });
await page.goto("https://dart.gemivo.de/", { waitUntil: "domcontentloaded" });
await page.waitForTimeout(1500);
await page.screenshot({ path: "/tmp/dart-sicht/10-home-neu.png" });
await page.locator("button.chip.num").filter({ hasText: /^2$/ }).first().click();
await page.fill("input[data-pi='0']", "Kay");
await page.fill("input[data-pi='1']", "Rico");
await page.getByRole("button", { name: "Spiel starten" }).click();
await page.waitForSelector(".padgrid .padkey.num", { timeout: 8000 });
for (let i = 0; i < 3; i++) { await page.locator(".padkey.hot", { hasText: "T20" }).click(); await page.waitForTimeout(200); }
await page.waitForTimeout(800);
await page.screenshot({ path: "/tmp/dart-sicht/11-duell-neu.png" });
console.log("SC-REQUESTS:", [...new Set(callerUrls.filter(u => u.includes("/sc-")))].join(" "));
await browser.close();
