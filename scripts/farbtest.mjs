import { chromium } from "playwright";
const A = ":root{--bg:#0e2417;--bg-soft:#14402a;--panel:#f5f2e6;--panel-ink:#1c2b1f;--ink:#edf3e6;--muted:#a8bfa5;--line:#2a4a35;--accent:#e2b13c;--accent-ink:#231a05;}";
const B = ":root{--bg:#15171c;--bg-soft:#22252c;--panel:#ffffff;--panel-ink:#17181c;--ink:#eceef2;--muted:#9aa0ad;--line:#3a3d45;--accent:#e2b13c;--accent-ink:#231a05;}";
const browser = await chromium.launch({ args: ["--mute-audio"] });
for (const [name, css] of [["A-arena", A], ["B-pdc", B]]) {
  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })).newPage();
  await page.goto("https://dart.gemivo.de/", { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(1200);
  await page.addStyleTag({ content: css });
  await page.waitForTimeout(300);
  await page.screenshot({ path: "/tmp/farb-" + name + "-home.png" });
  await page.locator("button.chip.num").filter({ hasText: /^2$/ }).first().click();
  await page.fill("input[data-pi='0']", "Kay");
  await page.fill("input[data-pi='1']", "Rico");
  await page.getByRole("button", { name: "Spiel starten" }).click();
  await page.waitForSelector(".padgrid .padkey.num", { timeout: 8000 });
  const t20 = page.locator(".padkey.hot", { hasText: "T20" });
  await t20.click(); await page.waitForTimeout(150);
  await t20.click(); await page.waitForTimeout(150);
  await t20.click(); await page.waitForTimeout(600);
  await page.screenshot({ path: "/tmp/farb-" + name + "-spiel.png" });
  console.log("SHOTS", name);
}
await browser.close();
