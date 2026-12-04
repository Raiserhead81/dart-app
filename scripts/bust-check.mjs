import { chromium } from "playwright";
const browser = await chromium.launch({ args: ["--mute-audio", "--autoplay-policy=no-user-gesture-required"] });
const page = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
const played = [];
page.on("request", r => { const u = r.url(); if (u.includes("/caller/") && u.includes(".mp3")) played.push(u.split("/en/")[1]); });
await page.goto("https://dart.gemivo.de/", { waitUntil: "domcontentloaded" });
await page.waitForTimeout(1500);
await page.fill("input[data-pi='0']", "Kay");
await page.getByRole("button", { name: "Spiel starten" }).click();
await page.waitForSelector(".padgrid .padkey.num", { timeout: 8000 });
const t20 = page.locator(".padkey.hot", { hasText: "T20" });
const s20 = page.locator(".padgrid .padkey.num", { hasText: /^20$/ }).first();
const miss = page.locator(".padkey", { hasText: "MISS" });
// Visit 1: 3x T20 = 180 -> sollte ph-180 ansagen (kein bust)
await t20.click(); await page.waitForTimeout(250);
await t20.click(); await page.waitForTimeout(250);
await t20.click(); await page.waitForTimeout(1000);
// Visit 2: 3x Single 20 = 60 -> sollte sc-60 ansagen (kein bust)
await s20.click(); await page.waitForTimeout(250);
await s20.click(); await page.waitForTimeout(250);
await s20.click(); await page.waitForTimeout(1000);
// Visit 3: 3x MISS = 0 Punkte, kein Bust -> sollte sc-0/no score ansagen
await miss.click(); await page.waitForTimeout(250);
await miss.click(); await page.waitForTimeout(250);
await miss.click(); await page.waitForTimeout(1000);
console.log("ANGEFRAGT:", [...new Set(played)].join(" "));
await browser.close();
