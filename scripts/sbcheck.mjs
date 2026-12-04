import { chromium } from "playwright";
const b = await chromium.launch();
const p = await (await b.newContext({ viewport: { width: 390, height: 844 } })).newPage();
await p.goto("https://dart.gemivo.de/");
await p.waitForTimeout(1200);
await p.fill("input[data-pi='0']", "Kay");
await p.getByRole("button", { name: "Spiel starten" }).click();
await p.waitForSelector(".padgrid .padkey.num", { timeout: 8000 });
const r = await p.evaluate(() => {
  const id = document.querySelector(".sb-id");
  const name = document.querySelector(".sb-pname");
  const leg = document.querySelector(".sb-legline");
  const row = document.querySelector(".sb-row");
  const cs = row ? getComputedStyle(row) : null;
  return { sbId: !!id, sbPname: !!name, sbLegline: !!leg, rowDisplay: cs ? cs.display : "-", cols: cs ? cs.gridTemplateColumns : "-", sbIdCol: id ? getComputedStyle(id).gridColumn : "-", sbIdRow: id ? getComputedStyle(id).gridRow : "-" };
});
console.log(JSON.stringify(r));
await b.close();
