// PLAY-STORE-Bilder (1080x1920) + Feature Graphic (1024x500) + Icon (512x512) aus dem Store-Bau.
// Jedes Bild: tiefgruener Grund (#0c1712), Gold-Akzent (#c9ab72), klare Headline + 1 Zeile Text,
// darunter die echte laufende App im Handy-Rahmen mit Tiefe (Rim, Kamera, Tasten, Licht, Boden-Schatten).
// Der Bildausschnitt sucht sich pro Screen eineScroll-Position, bei der keine Karte durchgeschnitten wird.
// Run: node bin/build-store.mjs && node scripts/store-shots.mjs
import { chromium } from "playwright";
import { mkdirSync, writeFileSync, readFileSync, existsSync, copyFileSync } from "node:fs";
import { createServer } from "node:http";
import { join, extname } from "node:path";

const OUT = process.env.OUT || (process.env.HOME + "/gemma-projekte/dart-app/build/store-assets");
mkdirSync(OUT, { recursive: true });
const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".woff2": "font/woff2", ".svg": "image/svg+xml" };
const ROOT = new URL("../build/store/www/", import.meta.url).pathname;

const server = createServer((req, res) => {
  const u = new URL(req.url, "http://x");
  if (u.pathname === "/caller/manifest.json") { res.writeHead(200, { "Content-Type": "application/json" }); return res.end(readFileSync(join(ROOT, "caller-manifest.json"))); }
  if (u.pathname.startsWith("/caller/")) { res.writeHead(404); return res.end(); }
  if (u.pathname.startsWith("/api/")) { res.writeHead(503, { "Content-Type": "application/json" }); return res.end("{\"error\":\"offline\"}"); }
  let f = join(ROOT, u.pathname);
  try { if (!existsSync(f) || extname(f) === "") f = join(ROOT, "index.html"); } catch (e) { f = join(ROOT, "index.html"); }
  res.writeHead(200, { "Content-Type": MIME[extname(f)] || "application/octet-stream" });
  res.end(readFileSync(f));
});
await new Promise(r => server.listen(0, "127.0.0.1", r));
const BASE = "http://127.0.0.1:" + server.address().port;

const SHOTS = [
  { id: "1-spielen", route: "play", h: "Spielen wie im TV", p: "X01, Cricket, Cut-Throat und mehr – mit echtem Studio-Caller.", setup: "game" },
  { id: "2-checkout", route: "play", h: "Checkout direkt im Blick", p: "Restpunkte, Finish-Weg und 3-Dart-Average live am Board.", setup: "checkout" },
  { id: "3-statistik", route: "stats", h: "Statistik, die zählt", p: "3-Dart-Schnitt, Doppel-Quote, Verlauf und Trefferbild – alles bleibt lokal.", setup: "stats" },
  { id: "4-training", route: "training", h: "Gezielt besser werden", p: "Trainingsplan für Doppel, Scoring und sichere Finishes.", setup: "none" },
  { id: "5-profil", route: "profile", light: true, h: "Dein Stil, deine Stimme", p: "Hell oder dunkel, eigene Stimme, kein Konto, keine Werbung.", setup: "none" },
  { id: "6-start", route: "home", h: "Sofort am Oche", p: "7 Tage kostenlos testen, danach einmalig 4,99 €. Kein Abo.", setup: "none" },
];

// 390x780 Mobile-Viewport, mit 1.7 vergroessert -> 663x1326: gestochen scharf, richtige Proportionen.
const wrap = (s) => `<!doctype html><html lang="de"><head><meta charset="utf-8"><style>
*{box-sizing:border-box}
body{margin:0;width:1080px;height:1920px;background:#0c1712;color:#f3ecd9;overflow:hidden;position:relative;
font-family:-apple-system,system-ui,"Segoe UI",Roboto,sans-serif}
.bg{position:absolute;inset:0;background:radial-gradient(ellipse 70% 48% at 50% 46%,#16261e 0%,#0c1712 72%)}
.glow{position:absolute;inset:0;background:radial-gradient(ellipse 46% 34% at 50% 54%,rgba(201,171,114,.2),rgba(201,171,114,0) 70%)}
.head{position:absolute;left:72px;right:72px;top:104px;text-align:center}
.kicker{display:inline-flex;align-items:center;gap:14px;font-size:22px;font-weight:700;letter-spacing:.28em;text-transform:uppercase;color:#e2c78e;margin-bottom:22px}
.kicker:before,.kicker:after{content:"";width:44px;height:2px;background:#c9ab72;opacity:.7}
h1{font-size:70px;line-height:1.06;font-weight:780;margin:0 0 22px;letter-spacing:-.022em;color:#f8f2e1;text-wrap:balance}
p{font-size:31px;line-height:1.4;color:#e2dbc8;margin:0 auto;max-width:800px;text-wrap:balance}
.stage{position:absolute;left:50%;transform:translateX(-50%);top:560px;width:1500px;height:1500px;opacity:.1;filter:saturate(.85)}
.floor{position:absolute;left:50%;transform:translateX(-50%);top:1770px;width:900px;height:150px;border-radius:50%;
background:radial-gradient(ellipse at center,rgba(0,0,0,.75),rgba(0,0,0,0) 68%)}
.phone{position:absolute;left:50%;transform:translateX(-50%);top:452px;width:707px;height:1372px;border-radius:64px;padding:8px;
background:linear-gradient(150deg,#6b6456 0%,#2a2b26 28%,#4a4740 52%,#15171a 78%,#3d3a33 100%);
box-shadow:0 60px 120px rgba(0,0,0,.78),0 0 0 2.5px rgba(226,199,142,.75),inset 0 2px 2px rgba(255,255,255,.28),inset 0 -2px 3px rgba(0,0,0,.6)}
.phone:before,.phone:after{content:"";position:absolute;right:-4px;width:4px;border-radius:3px;background:linear-gradient(90deg,#8d8575,#3a3830)}
.phone:before{top:250px;height:74px}.phone:after{top:350px;height:74px}
.btn{position:absolute;left:-4px;width:4px;border-radius:3px;background:linear-gradient(90deg,#3a3830,#8d8575);top:210px;height:120px}
.screen{width:691px;height:1356px;border-radius:57px;overflow:hidden;background:#0c1712;position:relative}
.screen:before{content:"";position:absolute;left:50%;top:18px;transform:translateX(-50%);width:22px;height:22px;border-radius:50%;
background:#000;box-shadow:inset 0 0 0 3px#14181a,0 0 0 1px rgba(255,255,255,.08);z-index:5}
.glass{position:absolute;inset:0;border-radius:57px;pointer-events:none;
background:linear-gradient(118deg,rgba(255,255,255,.06) 0%,rgba(255,255,255,0) 30%)}
iframe{display:block;width:390px;height:793px;border:0;transform:scale(1.7718);transform-origin:0 0;background:#0c1712}
</style></head><body>
<div class="bg"></div><img class="stage" src="${BASE}/icons/icon-512.png" alt=""><div class="glow"></div><div class="floor"></div>
<div class="head"><div class="kicker">DartPro</div><h1>${s.h}</h1><p>${s.p}</p></div>
<div class="phone"><div class="btn"></div><div class="screen"><iframe src="${BASE}/?theme=${s.light ? "light" : "dark"}#/${s.route}"></iframe><div class="glass"></div></div></div>
</body></html>`;

const browser = await chromium.launch({ args: ["--mute-audio"] });
const ctx = await browser.newContext({ deviceScaleFactor: 1 });
await ctx.addInitScript(() => {
  window.__DARTPRO_STUMM = true;
  try { const m = location.search.match(/[?&]theme=(light|dark)/); if (m) localStorage.setItem("dartpro-theme", m[1]); } catch (e) {}
  try { window.speechSynthesis.speak = () => {}; window.speechSynthesis.cancel(); } catch (e) {}
});
const errors = [];
ctx.on("page", p => p.on("pageerror", e => errors.push(String(e))));
const sleep = ms => new Promise(r => setTimeout(r, ms));

// ---------- Vorbereitungs-Tab: echte Spiele fuer realistische Daten ----------
const prep = await ctx.newPage();
await prep.setViewportSize({ width: 390, height: 844 });
await prep.goto(BASE + "/#/", { waitUntil: "domcontentloaded" });
await prep.waitForTimeout(800);
await prep.evaluate(() => { Element.prototype.requestFullscreen = function () { return Promise.resolve(); }; });
await prep.evaluate(() => localStorage.setItem("dartpro-onboarded", "1"));
await prep.reload({ waitUntil: "domcontentloaded" });
await sleep(800);

const startGame = async (names, mode = "101") => {
  await prep.goto(BASE + "/#/play", { waitUntil: "domcontentloaded" });
  await sleep(800);
  if (!(await prep.locator("input[data-pi]:visible").count())) {
    await prep.getByRole("button", { name: "Neues Spiel" }).first().click().catch(() => {});
    await sleep(500);
  }
  await prep.waitForSelector("input[data-pi]:visible", { timeout: 15000 });
  await prep.locator(".chip", { hasText: new RegExp("^" + mode + "$") }).first().click();
  if (names.length > 1 && (await prep.locator("input[data-pi]:visible").count()) < names.length) {
    await prep.locator(".chip", { hasText: /^2$/ }).first().click().catch(() => {});
    await sleep(300);
  }
  await prep.evaluate((ns) => {
    document.querySelectorAll("input[data-pi]").forEach((i, k) => {
      if (ns[k]) { i.value = ns[k]; i.dispatchEvent(new Event("input", { bubbles: true })); }
    });
  }, names);
  await prep.getByRole("button", { name: "Spiel starten" }).click();
  await prep.waitForSelector(".padkey", { timeout: 15000 });
  await sleep(500);
};
const key = async (re) => { await prep.locator(".padkey.num", { hasText: re }).first().click(); await sleep(120); };
const tapMod = async (cls) => { await prep.locator(".padkey." + cls).first().click().catch(() => {}); await sleep(100); };
// Ein Visit: bis zu 3 Darts, mod = "trp" | "dbl" | null (bleibt an bis zum Visit-Ende)
const darts = async (list) => {
  for (const [n, mod] of list) {
    if (mod) await tapMod(mod);
    await key(new RegExp("^" + n + "$"));
  }
  await sleep(1700);
};
const simple = async (n = 20, mod = null) => { for (let d = 0; d < 3; d++) { if (d === 0 && mod) await tapMod(mod); await key(new RegExp("^" + n + "$")); } await sleep(1700); };
const restOf = () => prep.evaluate(() => Number(document.querySelector(".pc-row .sb-circle-num, .pc-row .num")?.textContent) || 0);

async function finishGame() {
  for (let guard = 0; guard < 40; guard++) {
    let r = await restOf();
    if (!r) break;
    if (r > 120) { await simple(20, "trp"); continue; }   // T20-Block -> Trefferbild & T20-Quote
    if (r > 60) { await simple(19, "trp"); continue; }
    for (let d = 0; d < 3 && r > 1; d++) {
      r = await restOf();
      if (r === 50) { await darts([[25, "dbl"]]); break; }
      if (r <= 40 && r % 2 === 0) { await darts([[r / 2, "dbl"]]); break; }
      await key(/^1$/).catch(() => {}); await sleep(200);   // ungerade Reste glätten
    }
    await sleep(2200);
    const over = await prep.evaluate(() => /Match|Sieger|gewonnen|Gewinner|Game Shot/.test(document.querySelector("#view")?.textContent || "") && !document.querySelector(".padkey"));
    if (over) return true;
  }
  return false;
}

prep.on("dialog", d => d.accept().catch(() => {}));
const results = [];
for (let g = 0; g < 3; g++) { await startGame(["Leon"], "101"); results.push(await finishGame()); }
await startGame(["Leon"], "501"); results.push(await finishGame());
console.log("Spiele beendet:", results.join(","));

// ---------- Schnitt ohne durchgeschnittene Karte ----------
async function tidyCut(f) {
  await f.evaluate(() => {
    const vh = innerHeight, nav = 64;
    const all = [...document.querySelectorAll("#view, #view *")].filter((e) => e.scrollHeight > e.clientHeight + 20 && getComputedStyle(e).overflowY.match(/auto|scroll/));
    if (!all.length) return;
    const sc = all[0];
    const cards = [...document.querySelectorAll("#view [class*='panel'], #view [class*='card']")].filter((c) => c.getBoundingClientRect().width > innerWidth * 0.6);
    if (!cards.length) return;
    const max = sc.scrollHeight - sc.clientHeight, top0 = sc.getBoundingClientRect().top - sc.scrollTop;
    const edges = cards.map((c) => c.getBoundingClientRect().top - top0 + c.offsetHeight + 14);   // Unterkante + Rand
    let best = 0, bestScore = -1;
    for (let s = 0; s <= Math.min(max, 900); s += 8) {
      let score = 999;
      for (const e of edges) {
        score = Math.min(score, Math.abs(e - s - (vh - nav)), Math.abs(e - s));   // neither unten noch oben geschnitten
        if (score <= bestScore) break;
      }
      if (score > bestScore) { bestScore = score; best = s; }
    }
    sc.scrollTo({ top: best });
  });
}

async function shot(s) {
  console.log("START", s.id);
  const page = await ctx.newPage();
  await page.setViewportSize({ width: 1080, height: 1920 });
  await page.setContent(wrap(s), { waitUntil: "domcontentloaded" });
  await page.waitForSelector("iframe", { timeout: 10000 });
  await sleep(1000);
  const f = page.frames().find(fr => fr.url().startsWith(BASE)) || page.frames().find(fr => fr !== page.mainFrame());
  if (f) {
    await f.waitForSelector("#view, .rail", { timeout: 12000 }).catch(() => {});
    await sleep(700);
    await tidyCut(f).catch(() => {});
  }
  await sleep(900);
  await page.screenshot({ path: `${OUT}/phone-${s.id}.png`, timeout: 30000 });
  console.log("OK", s.id);
  await page.close();
}

for (const s of SHOTS.filter(x => x.id === "3-statistik" || x.id === "4-training" || x.id === "5-profil")) await shot(s);

// 501-Partie Leon vs Mara: volle Visit-Anzeige, 180, Doppel, danach Checkout
await startGame(["Leon", "Mara"], "501");
await darts([[20, "trp"], [20, null], [20, null]]);            // Leon 180 -> 321
await darts([[20, "trp"], [20, null], [19, null]]);            // Mara 139 -> 362
await darts([[20, "trp"], [19, null], [19, null]]);            // Leon 116 -> 205
await shot(SHOTS.find(x => x.id === "1-spielen"));              // (Bild zeigt den Spielstand nach dem Visit)
await darts([[20, "trp"], [20, null], [20, null]]);            // Mara 180 -> 182
await darts([[20, "dbl"], [12, null], [1, null]]);             // Leon 53 -> 152 (T20 T20 D16)
console.log("Rest fuer Checkout-Shot:", await restOf());
await shot(SHOTS.find(x => x.id === "2-checkout"));
await shot(SHOTS.find(x => x.id === "6-start"));

// Feature Graphic 1024x500: Claim links, zwei scharfe Screens rechts auf Licht-Buehne
const page = await ctx.newPage();
await page.setViewportSize({ width: 1024, height: 500 });
await page.setContent(`<!doctype html><html lang="de"><head><meta charset="utf-8"><style>
*{box-sizing:border-box}
body{margin:0;width:1024px;height:500px;overflow:hidden;background:#0c1712;color:#f3ecd9;
font-family:-apple-system,system-ui,"Segoe UI",Roboto,sans-serif;position:relative}
.bg{position:absolute;inset:0;background:radial-gradient(ellipse 60% 90% at 78% 40%,#1a2d23 0%,#0c1712 70%)}
.board{position:absolute;right:-150px;top:-150px;width:700px;height:700px;opacity:.13;filter:saturate(.9)}
.dart{position:absolute;right:232px;top:402px;width:210px;height:42px;filter:drop-shadow(0 10px 12px rgba(0,0,0,.6))}
.b{position:absolute;left:0;top:0;bottom:0;width:8px;background:linear-gradient(180deg,#9e7f47,#e2c78e,#9e7f47)}
.l{position:absolute;left:56px;top:92px;width:440px}
.k{font-size:17px;font-weight:750;letter-spacing:.26em;color:#e2c78e;text-transform:uppercase;margin-bottom:16px}
h1{font-size:60px;line-height:1.02;margin:0 0 16px;font-weight:800;letter-spacing:-.025em;color:#fbf6e7}
p{font-size:20px;line-height:1.42;color:#cdc6b5;margin:0 0 22px}
.chip{display:inline-block;padding:7px 15px;border-radius:999px;background:#c9ab72;color:#1c1a12;font-size:14.5px;font-weight:750}
.soft{margin-left:8px;background:rgba(201,171,114,.14);border:1px solid rgba(201,171,114,.45);color:#e8d3a6}
.ph{position:absolute;width:250px;height:520px;border-radius:32px;padding:7px;
background:linear-gradient(150deg,#6b6456,#2a2b26 30%,#15171a 75%,#3d3a33);
box-shadow:0 30px 60px rgba(0,0,0,.75),0 0 0 1px rgba(226,199,142,.45),inset 0 1px 1px rgba(255,255,255,.3)}
.sc{width:236px;height:506px;border-radius:26px;overflow:hidden;background:#0c1712;position:relative}
.sc:before{content:"";position:absolute;left:50%;top:7px;transform:translateX(-50%);width:9px;height:9px;border-radius:50%;background:#000;z-index:5}
iframe{display:block;width:390px;height:836px;border:0;transform:scale(.605);transform-origin:0 0;background:#0c1712}
#a{right:276px;top:-14px;transform:rotate(-5deg);z-index:2}
#b{right:20px;top:6px;transform:rotate(5deg);z-index:1}
</style></head><body>
<div class="bg"></div><div class="b"></div>
<img class="board" src="${BASE}/icons/icon-512.png" alt="">
<svg class="dart" viewBox="0 0 206 40"><g transform="rotate(-18 100 20)"><path d="M0 20 L26 12 L26 28Z M14 20 L36 13 L36 27Z M28 20 L48 12 L48 28Z" fill="#c8462f"/><rect x="46" y="16.5" width="96" height="7" rx="3.5" fill="#c9ab72"/><path d="M142 20 L196 20 L178 11 L160 20 L178 29Z" fill="#efe6d0"/><path d="M196 20 L204 20" stroke="#e8e3d6" stroke-width="3" stroke-linecap="round"/></g></svg>
<div class="l">
  <div class="k">DartPro · Android</div>
  <h1>Dart-Scorer mit TV-Caller</h1>
  <p>X01, Cricket, Statistik und Training – die Daten bleiben auf deinem Gerät. Keine Werbung.</p>
  <span class="chip">7 Tage gratis testen</span><span class="chip soft">danach einmalig 4,99 €</span>
</div>
<div class="ph" id="a"><div class="sc"><iframe src="${BASE}/?theme=dark#/play"></iframe></div></div>
<div class="ph" id="b"><div class="sc"><iframe src="${BASE}/?theme=dark#/stats"></iframe></div></div>
</body></html>`, { waitUntil: "domcontentloaded" });
await sleep(2600);
await page.screenshot({ path: OUT + "/feature-graphic.png", timeout: 30000 });
console.log("OK feature-graphic");

copyFileSync(join(ROOT, "icons", "icon-512.png"), join(OUT, "icon-512.png"));
console.log("OK icon-512");
console.log("Fehler:", errors.length ? errors.slice(0, 3) : "keine");
writeFileSync(OUT + "/README.txt", "Play Console Grafiken:\n- icon-512.png (App-Symbol 512x512 PNG)\n- feature-graphic.png (Funktionsgrafik 1024x500 PNG)\n- phone-1-spielen.png .. phone-6-start.png (Telefon-Screenshots 1080x1920 PNG)\n");
await browser.close();
server.close();
