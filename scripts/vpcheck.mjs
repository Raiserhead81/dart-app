import { chromium } from "playwright";
const b = await chromium.launch();
for (const vp of [{ width: 1280, height: 800 }, { width: 390, height: 844 }]) {
  const p = await (await b.newContext({ viewport: vp })).newPage();
  const errs = [];
  p.on("pageerror", e => errs.push(String(e).slice(0, 80)));
  await p.goto("https://dart.gemivo.de/?t=" + Date.now());
  await p.waitForTimeout(3000);
  console.log(vp.width + "x" + vp.height, "| ERRS:", errs.length ? errs.join(";") : "keine", "| INP:", await p.locator("input[data-pi]").count());
}
await b.close();
