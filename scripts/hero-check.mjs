import { chromium } from "playwright";
const b = await chromium.launch();
const p = await (await b.newContext({ viewport: { width: 390, height: 844 } })).newPage();
await p.goto("https://dart.gemivo.de/");
await p.waitForTimeout(1500);
const r = await p.evaluate(() => {
  const hero = document.querySelector("[class*=hero]");
  const h1 = document.querySelector("h1");
  const kick = document.querySelector(".setup-kicker");
  return { heroClass: hero ? hero.className : "KEIN", heroText: hero ? hero.textContent.slice(0,30) : "-", h1: h1 ? h1.textContent : "kein h1", kicker: kick ? kick.textContent : "kein kicker" };
});
console.log(JSON.stringify(r));
await b.close();
