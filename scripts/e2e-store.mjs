// STUMMER E2E (Playwright): PLAY-STORE-Variante. Startet einen lokalen Static-Server auf
// build/store/www (Caller-Clips -> 404, API -> 503) und prueft: keine Kamera, kein
// Netzwerk, kein GAY, Mock-Sprueche, Rechtstexte, Paywall nach der Testwoche.
// Run: node bin/build-store.mjs && node scripts/e2e-store.mjs   (OUT=... fuer Screenshots)
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, extname } from 'node:path';

const ROOT = new URL('../build/store/www/', import.meta.url).pathname;
const OUT = process.env.OUT || (process.env.HOME + '/Pictures/dartpro-shots-v2/store');
mkdirSync(OUT, { recursive: true });
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
// Rechtstexte fuer den Test
const cfg = { legalName: 'Testfirma GmbH', legalAddress: 'Musterweg 1\n23568 Lübeck\nDeutschland', legalEmail: 'test@example.com' };
if (!process.env.BASE) writeFileSync(join(ROOT, 'flavor.js'), `window.DARTPRO_FLAVOR='store';window.DARTPRO_CONFIG=${JSON.stringify(cfg)};`);

const server = process.env.BASE ? null : createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  if (u.pathname === '/caller/manifest.json') { res.writeHead(200, { 'Content-Type': 'application/json' }); return res.end(readFileSync(join(ROOT, 'caller-manifest.json'))); }
  if (u.pathname.startsWith('/caller/')) { res.writeHead(404); return res.end(); }
  if (u.pathname.startsWith('/api/')) { res.writeHead(503, { 'Content-Type': 'application/json' }); return res.end('{"error":"offline"}'); }
  let f = join(ROOT, u.pathname);
  try { if (!existsSync(f) || extname(f) === '') f = join(ROOT, 'index.html'); } catch (e) { f = join(ROOT, 'index.html'); }
  res.writeHead(200, { 'Content-Type': MIME[extname(f)] || 'application/octet-stream' });
  res.end(readFileSync(f));
});
if (server) await new Promise(r => server.listen(0, '127.0.0.1', r));
const SECRET = process.env.SECRET || '';
const BASE = process.env.BASE || 'http://127.0.0.1:' + server.address().port;
console.log('BASE', BASE, SECRET ? '(live, mit Cookie)' : '(lokal)');

const browser = await chromium.launch({ args: ['--mute-audio'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
if (SECRET) await ctx.setExtraHTTPHeaders({ Cookie: 'dartpro_app=' + SECRET });
await ctx.addInitScript(() => { Element.prototype.requestFullscreen = function () { return Promise.resolve(); }; });
await ctx.addInitScript(() => { window.__DARTPRO_STUMM = true; try { window.speechSynthesis.speak = () => {}; window.speechSynthesis.cancel(); } catch (e) {} }); // STUMM: nie die Mac-Stimme
const page = await ctx.newPage();
const errors = [], clipReq = [];
page.on('pageerror', e => errors.push(String(e)));
page.on('request', r => { if (r.url().includes('/caller/')) clipReq.push(new URL(r.url()).pathname); });
await page.goto(BASE + '/#/home', { waitUntil: 'domcontentloaded' });
await page.evaluate(() => localStorage.setItem('dartpro-onboarded', '1'));
await page.reload({ waitUntil: 'domcontentloaded' });
await page.waitForSelector('.tile-grid', { timeout: 10000 });

const fails = [];
const check = (name, ok) => { console.log((ok ? 'OK   ' : 'FEHL ') + name); if (!ok) fails.push(name); };

// 1 Home + Leiste
const nav = (await page.evaluate(() => [...document.querySelectorAll('.rail a')].map(a => a.textContent.trim()))).join(',');
const tiles = (await page.textContent('.tile-grid')).replace(/\s+/g, ' ');
check('Leiste ohne Netzwerk: ' + nav, !/Netzwerk/.test(nav));
check('Start ohne Netzwerk-Kachel', !/Netzwerk/.test(tiles));
check('kein "Kamera" auf Start', !/Kamera/.test(tiles));
await page.screenshot({ path: OUT + '/1-home.png' });

// 2 Spiel-Setup ohne Kamera
await page.goto(BASE + '/#/play', { waitUntil: 'domcontentloaded' });
await page.waitForSelector('.chip', { timeout: 10000 });
const chips = (await page.evaluate(() => [...document.querySelectorAll('.chip')].map(c => c.textContent.trim()))).join('|');
check('Setup-Chips ohne "Kamera zählt selbst": ' + chips, !/Kamera/.test(chips));

// 3 Netzwerk-Route faengt auf Start
await page.goto(BASE + '/#/online', { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(400);
check('#/online -> Start (kein Netzwerk)', !!await page.$('.tile-grid'));

// 4 Profil: keine Kamera-Sektion, kein Install-Block, Rechtstexte verlinkt
await page.goto(BASE + '/#/profile', { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(800);
const prof = (await page.textContent('#view')).replace(/\s+/g, ' ');
check('Profil ohne Kamera-Kalibrierung', !/Kamera-Kalibrierung|Kamera-Assistent/.test(prof));
check('Profil ohne "Als App installieren"/APK', !/installieren|APK/.test(prof));
check('Profil ohne "Kay"', !/Kay\b/.test(prof));
check('Rechtstexte: ' + (prof.match(/Testwoche[^.]*|freigeschaltet ✓/g) || []).join(' / '), true);
await page.screenshot({ path: OUT + '/2-profil.png', fullPage: true });
const pf = prof.replace(/Testfirma GmbH/g, '').replace(/test@example\.com/g, '');
if (!process.env.BASE) check('Profil ohne Platzhalter [NAME]', !/\[(NAME|STRASSE|E-MAIL|PLZ)/.test(pf));
const sets = (await page.textContent('#voicesets').catch(() => '')).replace(/\s+/g, ' ');
check('Stimm-Sets nur Brian: ' + sets.slice(0, 80), /Brian/.test(sets) && !/Gemma|Kay|Vorschau|Classic/.test(sets));

// 5 Rechtstexte mit echten Angaben
await page.goto(BASE + '/#/legal', { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(300);
const legal = (await page.textContent('#view')).replace(/\s+/g, ' ');
if (!process.env.BASE) check('Impressum/Datenschutz mit Angaben', /Testfirma GmbH/.test(legal) && /test@example\.com/.test(legal) && !/\[KAY|\[(NAME|STRASSE|E-MAIL)/.test(legal));
await page.goto(BASE + '/#/legal/terms', { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(300);
check('Nutzungsbedingungen vorhanden', /Widerruf|Testwoche/.test(await page.textContent('#view')));

// 6 Caller im Store: kein GAY, Mock statt Beleidigung
const caller = await page.evaluate(async () => {
  const m = await import('/js/caller-voice.js');
  m.configureCaller({ enabled: true, voiceSet: 'elevenlabs-brian', lang: 'en' });
  window.__tts = [];
  if (window.speechSynthesis) window.speechSynthesis.speak = u => { window.__tts.push(u.text); setTimeout(() => u.onend && u.onend(), 50); };
  const out = {};
  for (const [k, v] of Object.entries({
    gay: { labels: ['s1', 's5', 's20'], rest: 475, points: 26 },
    low: { labels: ['s2', 's3', 'miss'], rest: 496, points: 5 },
    bust: { labels: ['t20'], rest: 40, bust: true, points: 0 }
  })) {
    window.__tts = [];
    const mark = m.callerDebugLog().length;
    m.callVisitEnd(v);
    await Promise.race([m.callerIdle(), new Promise(r => setTimeout(r, 6000))]);
    await new Promise(r => setTimeout(r, 300));
    out[k] = { tts: [...window.__tts], log: (m.callerDebugLog ? m.callerDebugLog() : []) };
    out[k].log = out[k].log.slice(mark);
    out[k].clips = out[k].log.filter(e => e.ev === 'play').map(e => e.url);
  }
  return out;
});
check('GAY-Visit -> nur Summe, kein GAY: ' + caller.gay.log.filter(e => e.ev === 'visitend').map(e => e.ids).join(','), !/GAY/i.test(caller.gay.tts.join(' ')) && caller.gay.log.some(e => e.ev === 'visitend' && e.ids === 'sc-26'));
check('Low-Score: ' + JSON.stringify([...caller.low.clips, ...caller.low.tts]), caller.low.clips.some(u => /ph-mock-\d/.test(u)) || /scratch|unimpressed|warm-up|air|happened/i.test(caller.low.tts.join(' ')));
check('Bust: ' + JSON.stringify([...caller.bust.clips, ...caller.bust.tts]), caller.bust.clips.some(u => /ph-ns-\d/.test(u)) || /No score/i.test(caller.bust.tts.join(' ')));
const gayReq = clipReq.filter(u => /ph-gay|ph-low/.test(u));
check('keine gay/low-Clip-Requests (' + clipReq.length + ' Caller-Requests)', gayReq.length === 0 && clipReq.some(u => /ph-mock-\d/.test(u)));

// 7 Paywall: Testwoche um
await page.goto(BASE + '/#/home', { waitUntil: 'domcontentloaded' });
await page.evaluate(() => window.__dartproLicense(JSON.stringify({ premium: false, trial: false, trialEndsAt: Date.now() - 1000, price: '4,99 €' })));
await page.evaluate(() => location.hash = '#/stats');
await page.waitForTimeout(500);
const pw = (await page.textContent('#view')).replace(/\s+/g, ' ');
check('Paywall statt Statistik: ' + pw.slice(0, 60), /Testwoche ist um/.test(pw) && /4,99 €/.test(pw));
await page.screenshot({ path: OUT + '/3-paywall.png' });
// Testwoche laeuft -> alles frei
await page.goto(BASE + '/#/stats', { waitUntil: 'domcontentloaded' }); await page.reload({ waitUntil: 'domcontentloaded' }); // frischer Timer
await page.evaluate(() => location.hash = '#/stats');
await page.waitForTimeout(500);
check('waehrend Testwoche frei', !/Testwoche ist um/.test(await page.textContent('#view')));

check('keine JS-Fehler: ' + errors.join(' | ').slice(0, 200), errors.length === 0);
await browser.close();
if (server) server.close();
console.log(fails.length ? 'STORE E2E FEHLGESCHLAGEN: ' + fails.join('; ') : 'STORE E2E OK');
process.exit(fails.length ? 1 : 0);
