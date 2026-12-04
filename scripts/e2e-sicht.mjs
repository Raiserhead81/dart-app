import { chromium } from "playwright";
const BASE = "https://dart.gemivo.de";
const OUT = "/tmp/dart-sicht";
const browser = await chromium.launch({ args: ["--mute-audio"] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
const page = await ctx.newPage();
const shot = async (n) => { await page.waitForTimeout(600); await page.screenshot({ path: OUT + "/" + n + ".png" }); console.log("SHOT", n); };
const nav = async (t, n) => {
  await page.goto(BASE + "/", { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(1200);
  try { await page.getByText(t, { exact: false }).first().click({ timeout: 4000 }); await shot(n); }
  catch (e) { console.log("MISS", t); await page.screenshot({ path: OUT + "/" + n + "-miss.png" }); }
};
await page.goto(BASE + "/", { waitUntil: "domcontentloaded" });
await page.waitForTimeout(1200);
await shot("01-start");
await nav("STATISTIK", "02-statistik");
await nav("TRAINING", "03-training");
await nav("PROFIL", "04-profil");
await page.goto(BASE + "/", { waitUntil: "domcontentloaded" });
await page.fill("input[data-pi]", "Kay");
await page.waitForTimeout(300);
await shot("05-setup");
try { await page.getByRole("button", { name: /spiel starten|starten/i }).first().click({ timeout: 4000 }); } catch (e) { console.log("start-miss"); }
await page.waitForSelector(".padkey", { timeout: 8000 });
await shot("06-game-leer");
for (const k of ["20", "20", "20"]) { try { await page.locator(".padkey", { hasText: new RegExp("^" + k + "$") }).first().click({ timeout: 2000 }); } catch (e) {} }
await page.waitForTimeout(400);
await shot("07-game-geworfen");
await browser.close();
