// PLAY-STORE-Bilder (1080x1920) + Feature Graphic (1024x500) aus dem Store-Bau.
// Jedes Bild: dunkler Grund, Titel + eine Zeile Text, darunter die laufende App im Handy-Rahmen.
// Vorbereitung (Spiele spielen) laeuft in einem echten Tab, das Bild zeigt dieselbe App im
// iframe (gleicher Origin = gleicher Spielstand). Stumm, Caller-Clips -> 404.
// Run: node bin/build-store.mjs && node scripts/store-shots.mjs
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { createServer } from 'node:http';
import { join, extname } from 'node:path';

const OUT = process.env.OUT || (process.env.HOME + '/gemma-projekte/dart-app/build/store-assets');
mkdirSync(OUT, { recursive: true });
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
const ROOT = new URL('../build/store/www/', import.meta.url).pathname;
const server = createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  if (u.pathname === '/caller/manifest.json') { res.writeHead(200, { 'Content-Type': 'application/json' }); return res.end(readFileSync(join(ROOT, 'caller-manifest.json'))); }
  if (u.pathname.startsWith('/caller/')) { res.writeHead(404); return res.end(); }
  if (u.pathname.startsWith('/api/')) { res.writeHead(503, { 'Content-Type': 'application/json' }); return res.end('{"error":"offline"}'); }
  let f = join(ROOT, u.pathname);
  try { if (!existsSync(f) || extname(f) === '') f = join(ROOT, 'index.html'); } catch (e) { f = join(ROOT, 'index.html'); }
  res.writeHead(200, { 'Content-Type': MIME[extname(f)] || 'application/octet-stream' });
  res.end(readFileSync(f));
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const BASE = 'http://127.0.0.1:' + server.address().port;

const SHOTS = [
  { id: '1-spielen', route: 'play', h: 'Spielen wie im Fernsehen', p: 'X01, Cricket, Cut-Throat, Halve-It und Killer. Der Caller sagt jeden Wurf an.', setup: 'game' },
  { id: '2-checkout', route: 'play', h: 'Im Aus? Der Weg steht an der Scheibe', p: 'Checkout-Kombination und Spiel-Durchschnitt auf einen Blick.', setup: 'checkout' },
  { id: '3-statistik', route: 'stats', h: 'Dreierschnitt und Trefferbild', p: 'Jedes Spiel zählt. Alles bleibt auf dem Gerät.', setup: 'stats' },
  { id: '4-training', route: 'training', h: 'Training mit Plan', p: 'Gezielte Übungen für Doppel, Tripel und Checkout.', setup: 'none' },
  { id: '5-profil', route: 'profile', h: 'Dein Stil, deine Stimme', p: 'Themen, Sprache und Caller. Kein Konto, keine Werbung.', setup: 'none' },
  { id: '6-start', route: 'home', h: 'DartPro', p: 'Scorer, Statistik und Trainer für unterwegs. Einmal kaufen, für immer nutzen.', setup: 'none' },
];
const wrap = (s) => `<!doctype html><html lang="de"><head><meta charset="utf-8"><style>
*{box-sizing:border-box}body{margin:0;width:1080px;height:1920px;background:#0c1712;color:#f3ecd9;overflow:hidden;position:relative;
font-family:-apple-system,system-ui,'Segoe UI',Roboto,sans-serif}
.glow{position:absolute;left:-10%;right:-10%;top:520px;height:900px;background:radial-gradient(ellipse at center,rgba(201,171,114,.2),transparent 62%)}
.bleed{position:absolute;left:0;right:0;top:0;height:6px;background:#c9ab72}
.head{position:absolute;left:64px;right:64px;top:150px}
.kicker{font-size:24px;font-weight:700;letter-spacing:.24em;text-transform:uppercase;color:#c9ab72;margin-bottom:22px}
h1{font-size:60px;line-height:1.08;font-weight:750;margin:0 0 20px;letter-spacing:-.01em}
p{font-size:28px;line-height:1.4;color:#b9b2a0;margin:0}
.phone{position:absolute;left:50%;transform:translateX(-50%);top:560px;width:480px;height:1240px;border-radius:44px;padding:12px;
background:linear-gradient(160deg,#3a3a34,#15171a);box-shadow:0 40px 90px rgba(0,0,0,.65),0 0 0 1px rgba(201,171,114,.25)}
iframe{display:block;width:100%;height:100%;border:0;border-radius:34px;background:#0c1712}
</style></head><body><div class="glow"></div><div class="bleed"></div>
<div class="head"><div class="kicker">DartPro</div><h1>${s.h}</h1><p>${s.p}</p></div>
<div class="phone"><iframe src="${BASE}/#/${s.route}"></iframe></div></body></html>`;

const browser = await chromium.launch({ args: ['--mute-audio'] });
const ctx = await browser.newContext({ deviceScaleFactor: 1 });
await ctx.addInitScript(() => { window.__DARTPRO_STUMM = true; try { window.speechSynthesis.speak = () => {}; window.speechSynthesis.cancel(); } catch (e) {} }); // STUMM: nie die Mac-Stimme
const errors = [];
ctx.on('page', p => p.on('pageerror', e => errors.push(String(e))));
const sleep = ms => new Promise(r => setTimeout(r, ms));

// ---------- Vorbereitungs-Tab (echte Bedienung wie auf dem Handy) ----------
const prep = await ctx.newPage();
await prep.setViewportSize({ width: 390, height: 844 });
await prep.goto(BASE + '/#/', { waitUntil: 'domcontentloaded' });
await prep.waitForTimeout(900);
await prep.evaluate(() => { Element.prototype.requestFullscreen = function () { return Promise.resolve(); }; });
await prep.evaluate(() => localStorage.setItem('dartpro-onboarded', '1'));
await prep.reload({ waitUntil: 'domcontentloaded' });
await sleep(900);
const startGame = async (names, mode = '101') => {
  await prep.goto(BASE + '/#/play', { waitUntil: 'domcontentloaded' });
  await sleep(900);
  if (!(await prep.locator('input[data-pi]:visible').count())) {
    console.log('  kein Setup sichtbar. Buttons:', (await prep.evaluate(() => [...document.querySelectorAll('button')].map(b => b.textContent.trim().replace(/\s+/g, ' ')).filter(Boolean).slice(0, 25))).join('|'), '| hash', await prep.evaluate(() => location.hash));
    await prep.getByRole('button', { name: 'Neues Spiel' }).first().click();
  }
  await prep.waitForSelector('input[data-pi]:visible');
  await prep.locator('.chip', { hasText: new RegExp('^' + mode + '$') }).first().click();
  await prep.evaluate((ns) => { document.querySelectorAll('input[data-pi]').forEach((i, k) => { if (ns[k]) i.value = ns[k]; }); }, names);
  await prep.getByRole('button', { name: 'Spiel starten' }).click();
  await prep.waitForSelector('.padkey');
  await sleep(600);
};
const key = async (re) => { await prep.locator('.padkey.num', { hasText: re }).first().click(); await sleep(130); };
const visit = async (re = /^20$/) => { for (let d = 0; d < 3; d++) await key(re); await sleep(1750); };
const restOf = () => prep.evaluate(() => Number(document.querySelector('.pc-row .sb-circle-num, .pc-row .num')?.textContent) || 0);

async function finishGame() {
  for (let guard = 0; guard < 40; guard++) {
    let r = await restOf();
    if (!r) break;
    if (r > 60) { await visit(); continue; }
    // im Aus: auf Doppel/Bull spielen
    for (let d = 0; d < 3 && r > 0; d++) {
      r = await restOf();
      if (!r || r <= 1) break;
      const dbl = r === 50 || r % 2 === 0;
      if (dbl) {
        if (r === 50) await key(/^25$/).catch(() => {});
        else { const n = r / 2; await prep.locator('.padkey.dbl.on').count().catch(() => 0); await prep.locator('.padkey.num', { hasText: new RegExp('^' + n + '$') }).first().click().catch(() => {}); }
      } else await key(/^1$/);
      await sleep(220);
    }
    await sleep(2400);
    const over = await prep.evaluate(() => /Match|Sieger|gewonnen|Gewinner|Game Shot/.test(document.querySelector('#view').textContent) && !document.querySelector('.padkey'));
    if (over) return true;
  }
  return false;
}

prep.on('dialog', d => d.accept().catch(() => {}));
// --- 4 kurze 101er richtig zu Ende spielen (Statistik, Trefferbild) ---
const results = [];
for (let g = 0; g < 4; g++) { await startGame(['Leon'], '101'); results.push(await finishGame()); }
console.log('101er beendet:', results.join(','), '| Text:', (await prep.evaluate(() => document.querySelector('#view').textContent)).replace(/\s+/g, ' ').slice(0, 80));

// ---------- Bilder (laufendes Spiel wird dazwischen weitergeworfen) ----------
async function shot(s) {
  const page = await ctx.newPage();
  await page.setViewportSize({ width: 1080, height: 1920 });
  await page.setContent(wrap(s));
  await page.waitForSelector('iframe');
  await sleep(1200);
  const f = page.frames().find(fr => fr.url().startsWith(BASE)) || page.frames().find(fr => fr !== page.mainFrame());
  await f.waitForSelector('.rail', { timeout: 20000 });
  await sleep(1500);
  await page.screenshot({ path: `${OUT}/phone-${s.id}.png` });
  console.log('OK', s.id);
  await page.close();
}
for (const s of SHOTS.filter(x => x.setup === 'stats' || x.setup === 'none' && x.id !== '6-start')) await shot(s);

// --- 501-Partie: erst laufend, dann bis kurz vor dem Aus ---
await startGame(['Leon', 'Mara'], '501');
await visit(); await visit(); await visit();
await shot(SHOTS.find(x => x.setup === 'game'));
for (let v = 0; v < 14; v++) { const r = await restOf(); if (r && r <= 40) break; await visit(/^19$/); }
console.log('Rest vor dem Aus:', await restOf());
await shot(SHOTS.find(x => x.setup === 'checkout'));
await shot(SHOTS.find(x => x.id === '6-start'));

for (const s of SHOTS) {
  const page = await ctx.newPage();
  await page.setViewportSize({ width: 1080, height: 1920 });
  await page.setContent(wrap(s));
  await page.waitForSelector('iframe');
  await sleep(1200);
  const f = page.frames().find(fr => fr.url().startsWith(BASE)) || page.frames().find(fr => fr !== page.mainFrame());
  await f.waitForSelector('.rail', { timeout: 20000 });
  await sleep(1500);
  await page.screenshot({ path: `${OUT}/phone-${s.id}.png` });
  console.log('OK', s.id);
  await page.close();
}

// Feature Graphic 1024x500: zwei gekippte Screens, Claim links
const page = await ctx.newPage();
await page.setViewportSize({ width: 1024, height: 500 });
await page.setContent(`<!doctype html><html lang="de"><head><meta charset="utf-8"><style>
*{box-sizing:border-box}body{margin:0;width:1024px;height:500px;overflow:hidden;background:#0c1712;color:#f3ecd9;font-family:-apple-system,system-ui,'Segoe UI',Roboto,sans-serif;position:relative}
.g{position:absolute;right:-140px;bottom:-220px;width:900px;height:600px;background:radial-gradient(ellipse at center,rgba(201,171,114,.28),transparent 62%)}
.b{position:absolute;left:0;top:0;bottom:0;width:8px;background:#c9ab72}
.l{position:absolute;left:64px;top:96px;width:430px}
.k{font-size:17px;font-weight:700;letter-spacing:.26em;color:#c9ab72;text-transform:uppercase;margin-bottom:14px}
h1{font-size:58px;line-height:1.04;margin:0 0 16px;font-weight:760;letter-spacing:-.015em}p{font-size:20px;line-height:1.4;color:#b9b2a0;margin:0}
.ph{position:absolute;top:38px;width:300px;height:600px;border-radius:34px;padding:10px;background:linear-gradient(160deg,#3a3a34,#15171a);box-shadow:0 30px 70px rgba(0,0,0,.7),0 0 0 1px rgba(201,171,114,.25)}
iframe{display:block;width:100%;height:100%;border:0;border-radius:26px;background:#0c1712}
#a{right:330px;transform:rotate(-6deg)}#b{right:20px;transform:rotate(5deg)}
</style></head><body><div class="g"></div><div class="b"></div>
<div class="l"><div class="k">DartPro</div><h1>Dart-Scorer mit eigenem Caller</h1><p>X01, Cricket und mehr. 7 Tage kostenlos testen, dann einmalig 4,99 €.</p></div>
<div class="ph" id="a"><iframe src="${BASE}/#/play"></iframe></div>
<div class="ph" id="b"><iframe src="${BASE}/#/stats"></iframe></div></body></html>`);
await sleep(4000);
await page.screenshot({ path: OUT + '/feature-graphic.png' });
console.log('OK feature-graphic');
console.log('Fehler:', errors.length ? errors.slice(0, 3) : 'keine');
writeFileSync(OUT + '/README.txt', 'Play Console: phone-*.png = Telefon-Screenshots (1080x1920), feature-graphic.png = 1024x500, Icon 512: public/icons/icon-512.png\n');
await browser.close();
server.close();
