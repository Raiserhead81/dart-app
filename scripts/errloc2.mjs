import { chromium } from "playwright";
const b = await chromium.launch();
const p = await (await b.newContext({ viewport: { width: 390, height: 844 } })).newPage();
p.on("pageerror", e => { console.log("PAGEERROR:", e.message.slice(0, 200)); if (e.filename) console.log("FILE:", e.filename, "LINE:", e.lineno); });
await p.goto("https://dart.gemivo.de/?t=" + Date.now());
await p.waitForTimeout(3000);
const mods = await p.evaluate(() => performance.getEntriesByType("resource").filter(r => r.name.includes("/js/")).map(r => r.name.split("/js/")[1].split("?")[0] + ":" + r.transferSize).join(" "));
console.log("MODULE:", mods.slice(0, 300));
await b.close();
