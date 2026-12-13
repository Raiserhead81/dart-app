// PLAY-STORE-Bilder (1080x1920) + Feature Graphic (1024x500) + Icon (512x512) + Landing-Hero-Phone.
// Jedes Bild (KAY 13.12.): Anthrazit wie DartsWorld (#141719), roter Akzent (#c94343), klare Headline + 1 Zeile Text,
// darunter die echte laufende App im Android-Rahmen mit Tiefe (Rim, Punch-Hole, Tasten, Schatten).
// Run: node bin/build-store.mjs && node scripts/store-shots.mjs
import { chromium } from "playwright";
import { mkdirSync, writeFileSync, readFileSync, existsSync, copyFileSync } from "node:fs";
import { createServer } from "node:http";
import { join, extname } from "node:path";
const ONLY = process.env.ONLY ? process.env.ONLY.split(",") : null;

const OUT = process.env.OUT || (process.env.HOME + "/gemma-projekte/dart-app/build/store-assets");
const PUB_ICONS = new URL("../public/icons/", import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });
const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".woff2": "font/woff2", ".svg": "image/svg+xml" };
const ROOT = new URL("../build/store/www/", import.meta.url).pathname;

// KAY 13.12.: Rahmen-Seiten vom selben Ursprung ausliefern, sonst sperrt Chrome den Speicher im iframe
const WRAPS = new Map(); let wrapNo = 0;
const server = createServer((req, res) => {
  const u = new URL(req.url, "http://x");
  if (u.pathname.startsWith("/__wrap/")) { res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" }); return res.end(WRAPS.get(u.pathname) || ""); }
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
const showWrap = async (pg, html, opts) => { const k = "/__wrap/" + (++wrapNo); WRAPS.set(k, html); await pg.goto(BASE + k, opts); };

const SHOTS = [
  { id: "1-spielen", route: "play", h: "One Hundred and Eighty!", p: "Der Caller sagt jeden Wurf an, mit echter Studio-Stimme wie im TV.", live180: true },
  { id: "2-checkout", route: "play", h: "Checkout direkt im Blick", p: "Restpunkte, Finish-Weg und 3-Dart-Average live am Board." },
  { id: "3-statistik", route: "stats", h: "Statistik, die zählt", p: "3-Dart-Schnitt, Doppel-Quote, Verlauf und Trefferbild. Alles lokal." },
  { id: "4-training", route: "training", h: "Gezielt besser werden", p: "Trainingsplan für Doppel, Scoring und sichere Finishes." },
  { id: "5-profil", route: "profile", h: "Dein Stil, deine Stimme", p: "Studio-Caller, Sprache und Profile. Kein Konto, keine Werbung." },
  { id: "6-start", route: "home", h: "Sofort am Oche", p: "Einmaliger Kauf im Play Store. Alle Funktionen frei, kein Abo." },
];

// 390x740 Mobile-Viewport * 1.75 = 683x1295: gestochen scharf, echte Android-Proportionen.
const wrap = (s) => `<!doctype html><html lang="de"><head><meta charset="utf-8"><style>
@font-face{font-family:Inter;font-weight:100 900;src:url(${BASE}/fonts/inter-latin.woff2) format("woff2")}
*{box-sizing:border-box}
body{margin:0;width:1080px;height:1920px;background:#141719;color:#f4f4f2;overflow:hidden;position:relative;
font-family:Inter,-apple-system,system-ui,"Segoe UI",Roboto,sans-serif}
.bg{position:absolute;inset:0;background:radial-gradient(ellipse 72% 48% at 50% 46%,#24282b 0%,#141719 74%)}
.glow{position:absolute;inset:0;background:radial-gradient(ellipse 48% 36% at 50% 55%,rgba(201,67,67,.14),rgba(201,67,67,0) 70%)}
.head{position:absolute;left:72px;right:72px;top:100px;text-align:center}
.kicker{display:inline-flex;align-items:center;gap:14px;font-size:22px;font-weight:750;letter-spacing:.28em;text-transform:uppercase;color:#e46a6a;margin-bottom:20px}
.kicker:before,.kicker:after{content:"";width:44px;height:2px;background:#c94343;opacity:.75}
h1{font-size:70px;line-height:1.06;font-weight:800;margin:0 0 20px;letter-spacing:-.022em;color:#f4f4f2;text-wrap:balance}
p{font-size:31px;line-height:1.38;color:#b9bdc0;margin:0 auto;max-width:820px;text-wrap:balance}
.stage{position:absolute;left:50%;transform:translateX(-50%);top:510px;width:1460px;height:1460px;opacity:.14;filter:saturate(.85)}
.floor{position:absolute;left:50%;transform:translateX(-50%);top:1765px;width:860px;height:140px;border-radius:50%;
background:radial-gradient(ellipse at center,rgba(0,0,0,.78),rgba(0,0,0,0) 68%)}
.phone{position:absolute;left:50%;transform:translateX(-50%);top:434px;width:699px;height:1311px;border-radius:60px;padding:8px;
background:linear-gradient(150deg,#6b7075 0%,#2a2d30 28%,#4a4e52 52%,#15181a 78%,#3f4347 100%);
box-shadow:0 60px 120px rgba(0,0,0,.8),0 0 0 2.5px rgba(255,255,255,.16),inset 0 2px 2px rgba(255,255,255,.3),inset 0 -2px 3px rgba(0,0,0,.6)}
.phone:before,.phone:after{content:"";position:absolute;right:-4px;width:4px;border-radius:3px;background:linear-gradient(90deg,#8d9297,#3a3d40)}
.phone:before{top:250px;height:74px}.phone:after{top:350px;height:74px}
.btn{position:absolute;left:-4px;width:4px;border-radius:3px;background:linear-gradient(90deg,#3a3d40,#8d9297);top:210px;height:120px}
.screen{width:683px;height:1295px;border-radius:53px;overflow:hidden;background:${s.light ? "#141719" : "#141719"};position:relative}
.screen:before{content:"";position:absolute;left:50%;top:16px;transform:translateX(-50%);width:20px;height:20px;border-radius:50%;
background:#000;box-shadow:inset 0 0 0 3px #14181a,0 0 0 1px rgba(255,255,255,.1);z-index:5}
.glass{position:absolute;inset:0;border-radius:53px;pointer-events:none;background:linear-gradient(118deg,rgba(255,255,255,.06) 0%,rgba(255,255,255,0) 28%)}
iframe{display:block;width:390px;height:740px;border:0;transform:scale(1.75);transform-origin:0 0;background:${s.light ? "#141719" : "#141719"}}
</style></head><body>
<div class="bg"></div><img class="stage" src="${BASE}/icons/board-stage.png" alt=""><div class="glow"></div><div class="floor"></div>
<div class="head"><div class="kicker">DartPro</div><h1>${s.h}</h1><p>${s.p}</p></div>
<div class="phone"><div class="btn"></div><div class="screen"><iframe src="${BASE}/?theme=${s.light ? "light" : "dark"}#/${s.route}"></iframe><div class="glass"></div></div></div>
</body></html>`;

const browser = await chromium.launch({ args: ["--mute-audio"], ...(process.env.DARTPRO_BROWSER === "chromium" ? {} : { channel: "chrome" }) });
const ctx = await browser.newContext({ deviceScaleFactor: 1 });
await ctx.addInitScript(() => {
  window.__DARTPRO_STUMM = true;
  // Store-Bilder immer Deutsch (App waehlt sonst nach navigator.language)
  try { Object.defineProperty(navigator, "language", { get: () => "de", configurable: true }); Object.defineProperty(navigator, "languages", { get: () => ["de"], configurable: true }); } catch (e) {}
  try { const m = location.search.match(/[?&]theme=(light|dark)/); if (m) localStorage.setItem("dartpro-theme", m[1]); } catch (e) {}
  try { window.speechSynthesis.speak = () => {}; window.speechSynthesis.cancel(); } catch (e) {}
});
const errors = [];
ctx.on("page", p => p.on("pageerror", e => errors.push(String(e))));
const sleep = ms => new Promise(r => setTimeout(r, ms));

// ---------- Vorbereitungs-Tab: Profile + echte 501-Partien ----------
const prep = await ctx.newPage();
await prep.setViewportSize({ width: 390, height: 844 });
await prep.goto(BASE + "/#/", { waitUntil: "domcontentloaded" });
await sleep(700);
await prep.evaluate(() => {
  Element.prototype.requestFullscreen = function () { return Promise.resolve(); };
  localStorage.setItem("dartpro-onboarded", "1");
});
await prep.reload({ waitUntil: "domcontentloaded" });
await sleep(600);
prep.on("dialog", d => d.accept().catch(() => {}));

// Profile anlegen: Leon (aktiv) + Mara
await prep.goto(BASE + "/#/profile", { waitUntil: "domcontentloaded" });
await sleep(600);
for (const name of ["Leon", "Mara"]) {
  const inp = prep.locator(".spinput input").first();
  await inp.fill(name);
  await prep.getByRole("button", { name: /Profil anlegen/ }).click();
  await sleep(300);
}
// Leon aktiv setzen (falls Mara aktiv wurde)
const leonCard = prep.locator(".listitem", { hasText: "Leon" }).first();
if (await leonCard.getByRole("button", { name: "aktiv setzen" }).count()) {
  await leonCard.getByRole("button", { name: "aktiv setzen" }).click();
  await sleep(300);
}
console.log("Profile angelegt: Leon (aktiv), Mara");

const startGame = async (names, mode = "501", firstTo = 1) => {
  // KAY 13.12.: #/play/neu oeffnet das Setup auch bei laufendem Spiel
  await prep.goto(BASE + "/#/play/neu", { waitUntil: "domcontentloaded" });
  await sleep(650);
  if (!(await prep.locator("input[data-pi]:visible").count())) {
    await prep.getByRole("button", { name: "Neues Spiel" }).first().click().catch(() => {});
    await sleep(450);
  }
  await prep.waitForSelector("input[data-pi]:visible", { timeout: 15000 });
  await prep.locator(".chip", { hasText: new RegExp("^" + mode + "$") }).first().click();
  // First to: Zahlen-Chips direkt nach dem Label "Legs ... (First to)"
  await prep.evaluate((ft) => { const lab = [...document.querySelectorAll(".setup-card .small.muted")].find(e => /First to/i.test(e.textContent)); const row = lab && lab.nextElementSibling; const c = row && [...row.querySelectorAll(".chip")].find(b => b.textContent.trim() === String(ft)); c && c.click(); }, firstTo);
  if (names.length > 1 && (await prep.locator("input[data-pi]:visible").count()) < names.length) {
    await prep.locator(".chip", { hasText: /^2$/ }).first().click().catch(() => {});
    await sleep(250);
  }
  await prep.evaluate((ns) => {
    document.querySelectorAll("input[data-pi]").forEach((i, k) => {
      if (ns[k]) { i.value = ns[k]; i.dispatchEvent(new Event("input", { bubbles: true })); }
    });
  }, names);
  await prep.getByRole("button", { name: "Spiel starten" }).click();
  await prep.waitForSelector(".padkey", { timeout: 15000 });
  await sleep(450);
};

// Wichtig: TRIPLE / DOUBLE gilt pro Dart -> fuer jeden Triple/Double-Dart explizit angeben!
const tapKey = async (n) => {
  await prep.locator(".padkey", { hasText: new RegExp("^" + n + "$") }).first().click();
  await sleep(110);
};
const tapMod = async (cls) => {
  await prep.locator(".padkey." + cls).first().click();
  await sleep(90);
};
const visit = async (list) => {
  for (const [n, mod] of list) {
    if (mod) await tapMod(mod);
    await tapKey(n);
  }
  await sleep(1550);
};
const restOf = () => prep.evaluate(() => Number(document.querySelector(".pc-row.active .sb-circle-num, .pc-row .sb-circle-num")?.textContent) || 0);

// ---------- 3 realistische 501 Double Out Partien fuer glaubwuerdige Statistik ----------
// Spiel 1: 18 Darts, 1x 180, 83.5 Schnitt, 1/4 Doppel (25%)
await startGame(["Leon"], "501", 1);
await visit([[20, "trp"], [20, "trp"], [20, "trp"]]); // 180 -> 321
await visit([[20, null], [20, null], [5, null]]);      //  45 -> 276
await visit([[20, "trp"], [20, null], [20, null]]);    // 100 -> 176
await visit([[20, "trp"], [20, null], [20, null]]);    // 100 ->  76
await visit([[20, null], [16, null], [0, null]]);      //  36 ->  40 (Miss auf D20)
await visit([[0, null], [0, null], [20, "dbl"]]);      //  40 ->   0 Checkout!
await sleep(800);

// Spiel 2: 17 Darts, 140er, 88.4 Schnitt, 1/2 Doppel (50%)
await startGame(["Leon"], "501", 1);
await visit([[20, "trp"], [20, "trp"], [20, null]]);   // 140 -> 361
await visit([[20, "trp"], [20, null], [5, null]]);     //  85 -> 276
await visit([[20, null], [20, null], [20, null]]);     //  60 -> 216
await visit([[20, "trp"], [20, null], [20, null]]);    // 100 -> 116
await visit([[20, "trp"], [20, null], [4, null]]);     //  84 ->  32
await visit([[0, null], [16, "dbl"]]);                 //  32 ->   0 Checkout!
await sleep(800);

// Spiel 3: 20 Darts, 75.2 Schnitt, 1/3 Doppel (33%) -> Gesamtschnitt ~82, ~18 Darts/Leg, ~33% Doppel!
await startGame(["Leon"], "501", 1);
await visit([[20, "trp"], [20, null], [20, null]]);    // 100 -> 401
await visit([[20, null], [20, null], [20, null]]);     //  60 -> 341
await visit([[19, "trp"], [19, null], [19, null]]);    //  95 -> 246
await visit([[20, "trp"], [20, null], [5, null]]);     //  85 -> 161
await visit([[20, "trp"], [20, null], [1, null]]);     //  81 ->  80
await visit([[20, null], [20, null], [0, null]]);      //  40 ->  40 (Miss auf D20)
await visit([[0, null], [20, "dbl"]]);                 //  40 ->   0 Checkout!
await sleep(800);
console.log("3 echte 501-Spiele beendet");

async function tidyCut(f) {
  await f.evaluate(() => {
    const vh = innerHeight, nav = 64;
    const all = [...document.querySelectorAll("#view, #view *")].filter((e) => e.scrollHeight > e.clientHeight + 20 && getComputedStyle(e).overflowY.match(/auto|scroll/));
    if (!all.length) return;
    const sc = all[0];
    // Bei Statistik/Profil/Training ganz oben bleiben wenn die oberen Bloecke sauber sitzen
    sc.scrollTo({ top: 0 });
  });
}

async function shot(s) {
  if (ONLY && !ONLY.includes(s.id)) return;
  console.log("START", s.id);
  const page = await ctx.newPage();
  await page.setViewportSize({ width: 1080, height: 1920 });
  await showWrap(page, wrap(s), { waitUntil: "domcontentloaded" });
  await page.waitForSelector("iframe", { timeout: 10000 });
  await sleep(1000);
  const f = page.frames().find(fr => fr !== page.mainFrame() && fr.url().startsWith(BASE)) || page.frames().find(fr => fr !== page.mainFrame());
  if (f) {
    await f.waitForSelector("#view, .rail", { timeout: 12000 }).catch(() => {});
    await sleep(600);
    await tidyCut(f).catch(() => {});
    // 180er-Moment live werfen: 3x T20, Screenshot waehrend der Vollbild-Flash steht
    if (s.live180 && f) {
      // Klicks per DOM: das iframe ist per CSS-transform skaliert, Locator-Klicks landen daneben
      const click = (sel, t) => f.evaluate(([sel, t]) => { const k = [...document.querySelectorAll(sel)].find(e => !t || e.textContent.trim() === t); k && k.click(); return !!k; }, [sel, t]);
      const pills = () => f.evaluate(() => document.querySelectorAll(".dartpill").length);
      const active = () => f.evaluate(() => document.querySelector(".pc-row.active")?.innerText.split("\n").filter(Boolean).slice(-1)[0] || "");
      // sauberer Start: offene Darts zuruecknehmen, bis nichts mehr aussteht
      for (let i = 0; i < 8 && await pills(); i++) { await click(".padkey.back"); await sleep(160); }
      await sleep(1800);
      // erster Spieler (oben in der Karte) soll den 180er werfen: sonst wirft der andere kurz 60
      if ((await active()) !== "Leon") { for (let i = 0; i < 3; i++) { await click(".padkey", "20"); await sleep(160); } await sleep(1900); }
      for (let i = 0; i < 3; i++) { await click(".padkey.trp"); await sleep(120); await click(".padkey", "20"); await sleep(240); }
      // KAY 13.12.: auf die 180-Einblendung warten (steht nur ~1 s), dann sofort fotografieren
      for (let i = 0; i < 40 && !(await f.evaluate(() => !!document.querySelector("#bigevent .one80"))); i++) await sleep(50);
      // Faellt der Moment ausserhalb des Fensters: dasselbe Markup wie flashBig('180', 'one80', ...) in play.js
      await f.evaluate(() => { const h = document.getElementById("bigevent"); if (h && !h.querySelector(".one80")) h.innerHTML = '<div class="bigevent one80"><div class="bigevent-text display">180</div><div class="bigevent-sub">ONE HUNDRED AND EIGHTY!</div></div>'; });
      await sleep(450);
      console.log("DEBUG aktiv:", await active(), "pills:", await pills(), "flash:", await f.evaluate(() => document.querySelector("#bigevent")?.innerText?.replace(/\s+/g, " ").slice(0, 40) || "(leer)"));
    }
  }
  await sleep(200);
  await page.screenshot({ path: `${OUT}/phone-${s.id}.png`, timeout: 30000 });
  // (frueher: zusaetzliches "-ohne"-Bild, landete versehentlich im Store-Ordner)
  console.log("OK", s.id);
  await page.close();
}

for (const s of SHOTS.filter(x => ["3-statistik", "4-training", "5-profil"].includes(x.id))) {
  await shot(s);
}

// ---------- Live 501-Match Leon vs Mara (FT3) ----------
await startGame(["Leon", "Mara"], "501", 3);
await visit([[20, "trp"], [20, "trp"], [20, "trp"]]);  // Leon 180 -> 321
await visit([[20, "trp"], [20, "trp"], [19, null]]);   // Mara 139 -> 362
await visit([[20, "trp"], [20, null], [20, null]]);    // Leon 100 -> 221
console.log("Stand fuer 1-spielen (aktiver Spieler Rest):", await restOf());
await shot(SHOTS.find(x => x.id === "1-spielen"));

// Weiter bis Leon auf Checkout 121 steht (und DRAN ist!)
await visit([[20, "trp"], [20, "trp"], [20, null]]);   // Mara 140 -> 222
await visit([[20, "trp"], [20, null], [20, null]]);    // Leon 100 -> 121
await visit([[20, null], [20, null], [20, null]]);     // Mara  60 -> 162 -> Leon (121) ist dran!
console.log("Stand fuer 2-checkout (soll 121 sein):", await restOf());
await shot(SHOTS.find(x => x.id === "2-checkout"));
await shot(SHOTS.find(x => x.id === "6-start"));

if (ONLY) { await browser.close(); process.exit(0); }
// ---------- Freigestelltes Hero-Handy fuer die Landingpage (public/icons/hero-app.png) ----------
{
  const hp = await ctx.newPage();
  await hp.setViewportSize({ width: 460, height: 870 });
  await showWrap(hp, `<!doctype html><html lang="de"><head><meta charset="utf-8"><style>
  @font-face{font-family:Inter;font-weight:100 900;src:url(${BASE}/fonts/inter-latin.woff2) format("woff2")}
*{box-sizing:border-box}
  html,body{margin:0;width:460px;height:870px;background:transparent;overflow:hidden;display:grid;place-items:center}
  .phone{width:410px;height:820px;border-radius:46px;padding:7px;position:relative;
  background:linear-gradient(150deg,#6b7075 0%,#2a2d30 28%,#4a4e52 52%,#15181a 78%,#3f4347 100%);
  box-shadow:0 24px 44px rgba(0,0,0,.65),0 0 0 2px rgba(255,255,255,.16),inset 0 2px 2px rgba(255,255,255,.3)}
  .sc{width:396px;height:806px;border-radius:40px;overflow:hidden;background:#141719;position:relative}
  .sc:before{content:"";position:absolute;left:50%;top:11px;transform:translateX(-50%);width:13px;height:13px;border-radius:50%;background:#000;z-index:5}
  iframe{display:block;width:390px;height:794px;border:0;transform:scale(1.015);transform-origin:0 0;background:#141719}
  </style></head><body>
  <div class="phone"><div class="sc"><iframe src="${BASE}/?theme=dark#/play"></iframe></div></div>
  </body></html>`, { waitUntil: "domcontentloaded" });
  await sleep(1600);
  await hp.screenshot({ path: join(PUB_ICONS, "hero-app.png"), omitBackground: true, timeout: 30000 });
  console.log("OK hero-app.png");
  await hp.close();
}

// ---------- Feature Graphic 1024x500: Claim links, zwei vollstaendige Handys rechts ----------
{
  const page = await ctx.newPage();
  await page.setViewportSize({ width: 1024, height: 500 });
  await showWrap(page, `<!doctype html><html lang="de"><head><meta charset="utf-8"><style>
  @font-face{font-family:Inter;font-weight:100 900;src:url(${BASE}/fonts/inter-latin.woff2) format("woff2")}
*{box-sizing:border-box}
  body{margin:0;width:1024px;height:500px;overflow:hidden;background:#141719;color:#f4f4f2;
  font-family:Inter,-apple-system,system-ui,"Segoe UI",Roboto,sans-serif;position:relative}
  .bg{position:absolute;inset:0;background:radial-gradient(ellipse 64% 105% at 75% 50%,#26292c 0%,#141719 72%)}
  .glow{position:absolute;inset:0;background:radial-gradient(circle 280px at 74% 52%,rgba(201,67,67,.12),rgba(201,67,67,0) 72%)}
  .board{position:absolute;right:-170px;top:-115px;width:730px;height:730px;opacity:.14;filter:saturate(.9)}
  .b{position:absolute;left:0;top:0;bottom:0;width:8px;background:linear-gradient(180deg,#c94343,#e46a6a,#c94343)}
  .l{position:absolute;left:54px;top:66px;width:438px}
  .brandrow{display:flex;align-items:center;gap:12px;margin-bottom:20px}
  .brandrow img{width:40px;height:40px;border-radius:10px;box-shadow:0 4px 12px rgba(0,0,0,.45)}
  .k{font-size:16px;font-weight:800;letter-spacing:.24em;color:#e46a6a;text-transform:uppercase}
  h1{font-size:54px;line-height:1.04;margin:0 0 16px;font-weight:800;letter-spacing:-.025em;color:#f4f4f2}
  p{font-size:20px;line-height:1.42;color:#b9bdc0;margin:0 0 26px}
  .chip{display:inline-block;padding:11px 18px;border-radius:999px;background:#f4f4f2;color:#141719;font-size:15.5px;font-weight:800;box-shadow:0 6px 18px rgba(0,0,0,.4)}
  /* Zwei vollstaendige Handys mit echtem 390x740 Viewport (scale 0.54 -> 211x400 + 12px Rahmen = 223x412) */
  .ph{position:absolute;width:225px;height:414px;border-radius:28px;padding:7px;
  background:linear-gradient(150deg,#6b7075,#2a2d30 30%,#15181a 75%,#3f4347);
  box-shadow:0 24px 50px rgba(0,0,0,.78),0 0 0 1.5px rgba(255,255,255,.16),inset 0 1px 1px rgba(255,255,255,.3)}
  .sc{width:211px;height:400px;border-radius:22px;overflow:hidden;background:#141719;position:relative}
  .sc:before{content:"";position:absolute;left:50%;top:6px;transform:translateX(-50%);width:7px;height:7px;border-radius:50%;background:#000;z-index:5}
  iframe{display:block;width:390px;height:740px;border:0;transform:scale(.541);transform-origin:0 0;background:#141719}
  #a{right:262px;top:36px;transform:rotate(-3.5deg);z-index:2}
  #b{right:34px;top:52px;transform:rotate(3.5deg);z-index:1}
  </style></head><body>
  <div class="bg"></div><img class="board" src="${BASE}/icons/board-stage.png" alt=""><div class="glow"></div><div class="b"></div>
  <div class="l">
    <div class="brandrow"><img src="${BASE}/icons/icon-512.png" alt=""><div class="k">DartPro · Android</div></div>
    <h1>Dart-Scorer mit TV-Caller</h1>
    <p>X01, Cricket, Statistik und Training. Deine Daten bleiben lokal, keine Werbung.</p>
    <span class="chip">Einmaliger Kauf · alle Funktionen frei</span>
  </div>
  <div class="ph" id="a"><div class="sc"><iframe src="${BASE}/?theme=dark#/play"></iframe></div></div>
  <div class="ph" id="b"><div class="sc"><iframe src="${BASE}/?theme=dark#/stats"></iframe></div></div>
  </body></html>`, { waitUntil: "domcontentloaded" });
  await sleep(2200);
  await page.screenshot({ path: OUT + "/feature-graphic.png", timeout: 30000 });
  console.log("OK feature-graphic");
  await page.close();
}

copyFileSync(join(ROOT, "icons", "icon-512.png"), join(OUT, "icon-512.png"));
console.log("OK icon-512");
console.log("Fehler:", errors.length ? errors.slice(0, 3) : "keine");
writeFileSync(OUT + "/README.txt", "Play Console Grafiken:\n- icon-512.png (App-Symbol 512x512 PNG)\n- feature-graphic.png (Funktionsgrafik 1024x500 PNG)\n- phone-1-spielen.png .. phone-6-start.png (Telefon-Screenshots 1080x1920 PNG)\n");
await browser.close();
server.close();
