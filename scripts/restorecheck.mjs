import { chromium } from "playwright";
const browser = await chromium.launch({ args: ["--mute-audio", "--autoplay-policy=no-user-gesture-required"] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", e => errors.push(String(e).slice(0, 200)));
page.on("console", m => { if (m.type() === "error") errors.push("CONSOLE: " + m.text().slice(0, 200)); });
await page.goto("https://dart.gemivo.de/?t=" + Date.now(), { waitUntil: "domcontentloaded" });
await page.waitForTimeout(1200);
await page.fill("input[data-pi='0']", "Kay");
await page.getByRole("button", { name: "Spiel starten" }).click();
await page.waitForSelector(".padgrid .padkey.num", { timeout: 8000 });
const t20 = page.locator(".padkey.hot", { hasText: "T20" });
await t20.click(); await page.waitForTimeout(200);
await t20.click(); await page.waitForTimeout(200);
await t20.click(); await page.waitForTimeout(500);
console.log("VOR RELOAD — Pad da:", await page.locator(".padgrid").count(), "| Fehler:", errors.length);
await page.reload({ waitUntil: "domcontentloaded" });
await page.waitForTimeout(3500);
const r = await page.evaluate(() => ({
  pad: document.querySelectorAll(".padgrid").length,
  padkeys: document.querySelectorAll(".padkey").length,
  sbRows: document.querySelectorAll(".sb-row").length,
  game: document.querySelectorAll(".view-game").length,
  boot: document.getElementById("boot-hint") ? document.getElementById("boot-hint").textContent : "weg"
}));
console.log("NACH RELOAD:", JSON.stringify(r));
console.log("FEHLER:", errors.length ? errors.slice(0, 5).join(" | ") : "keine");
await page.screenshot({ path: "/tmp/restore.png" });
await browser.close();
