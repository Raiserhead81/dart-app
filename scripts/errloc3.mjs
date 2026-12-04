import { chromium } from "playwright";
const b = await chromium.launch();
const p = await (await b.newContext({ viewport: { width: 390, height: 844 } })).newPage();
p.on("pageerror", e => { console.log("ERR-STACK:", (e.stack || String(e)).slice(0, 400)); });
await p.goto("https://dart.gemivo.de/?t=" + Date.now());
await p.waitForTimeout(3000);
await b.close();
