import { chromium } from "playwright";
const b = await chromium.launch();
const p = await (await b.newContext({ viewport: { width: 390, height: 844 } })).newPage();
p.on("pageerror", e => console.log("PAGEERROR:", String(e).slice(0, 100)));
p.on("console", m => { if (m.type() === "error") console.log("CONS:", m.text().slice(0, 100), "@", m.location() ? JSON.stringify({ url: m.location().url.slice(-40), line: m.location().lineNumber }) : "-"); });
await p.goto("https://dart.gemivo.de/?t=" + Date.now());
await p.waitForTimeout(3000);
await b.close();
