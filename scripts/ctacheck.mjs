import { chromium } from "playwright";
const b = await chromium.launch();
const p = await (await b.newContext({ viewport: { width: 390, height: 844 } })).newPage();
await p.goto("https://dart.gemivo.de/");
await p.waitForTimeout(1500);
const r = await p.evaluate(() => {
  const btn = [...document.querySelectorAll("button")].find(x => x.textContent.trim() === "Spiel starten");
  if (!btn) return { found: false };
  const bar = btn.closest(".cta-bar");
  const rb = btn.getBoundingClientRect();
  const cs = getComputedStyle(btn);
  const rr = bar ? bar.getBoundingClientRect() : null;
  const rcs = bar ? getComputedStyle(bar) : null;
  const rail = document.querySelector(".rail").getBoundingClientRect();
  return { found: true, btn: { x: Math.round(rb.x), y: Math.round(rb.y), w: Math.round(rb.width), h: Math.round(rb.height), display: cs.display, vis: cs.visibility, op: cs.opacity }, bar: rr ? { y: Math.round(rr.y), h: Math.round(rr.h), pos: rcs.position, bottom: rcs.bottom } : null, rail: { y: Math.round(rail.y), h: Math.round(rail.h) }, overlapRail: rr ? (rr.y + rr.h > rail.y) : null };
});
console.log(JSON.stringify(r));
await b.close();
