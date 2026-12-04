import { chromium } from "playwright";
const b = await chromium.launch();
const p = await (await b.newContext({ viewport: { width: 390, height: 844 } })).newPage();
await p.goto("https://dart.gemivo.de/");
await p.waitForTimeout(1500);
const r = await p.evaluate(() => {
  const chip = document.querySelector(".setup-card .chip:not(.on)");
  const logo = document.querySelector(".setup-logo");
  const opt = document.querySelector(".chip.opt");
  const g = el => el ? getComputedStyle(el) : null;
  const c = g(chip), l = g(logo), o = g(opt);
  return { chipColor: c ? c.color : "-", chipBorder: c ? c.borderColor : "-", logoSize: l ? l.fontSize : "-", optWrap: o ? o.whiteSpace : "-" };
});
console.log(JSON.stringify(r));
await b.close();
