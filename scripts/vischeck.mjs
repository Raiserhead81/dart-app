import { chromium } from "playwright";
const b = await chromium.launch();
const p = await (await b.newContext({ viewport: { width: 390, height: 844 } })).newPage();
const errs = [];
p.on("pageerror", e => errs.push(String(e).slice(0, 150)));
await p.goto("https://dart.gemivo.de/?t=" + Date.now());
await p.waitForTimeout(3000);
const r = await p.evaluate(() => {
  const inp = document.querySelector("input[data-pi='0']");
  const card = document.querySelector(".setup-card");
  const view = document.getElementById("view");
  if (!inp) return { inp: false };
  const r = inp.getBoundingClientRect();
  const cs = getComputedStyle(inp);
  const cc = card ? getComputedStyle(card) : null;
  return { inp: true, rect: { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }, vis: cs.visibility, disp: cs.display, card: cc ? { disp: cc.display, vis: cc.visibility, h: Math.round(card.getBoundingClientRect().height) } : null, viewKids: view ? view.children.length : 0, viewHTMLLen: view ? view.innerHTML.length : 0 };
});
console.log(JSON.stringify(r), "| ERRS:", errs.join(";") || "keine");
await b.close();
