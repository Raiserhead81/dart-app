import { chromium } from "playwright";
const browser = await chromium.launch({ args: ["--mute-audio"] });
for (const vp of [{ width: 390, height: 844 }, { width: 844, height: 390 }]) {
  const ctx = await browser.newContext({ viewport: vp });
  const page = await ctx.newPage();
  await page.goto("https://dart.gemivo.de/", { waitUntil: "domcontentloaded" });
  await page.fill("input[data-pi]", "Kay");
  await page.getByRole("button", { name: /starten/i }).first().click();
  await page.waitForSelector(".padkey", { timeout: 8000 });
  const r = await page.evaluate(() => {
    const vg = document.querySelector(".view-game");
    const cs = getComputedStyle(vg);
    return { landscape: matchMedia("(orientation: landscape)").matches, display: cs.display, cols: cs.gridTemplateColumns, vgW: Math.round(vg.getBoundingClientRect().width) };
  });
  console.log(vp.width + "x" + vp.height, JSON.stringify(r));
  await ctx.close();
}
await browser.close();
