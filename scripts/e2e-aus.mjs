// STUMMER E2E (Playwright): Leg-Ø + Darts an den Karten, Spiel-Ø an der Scheibe,
// Checkout-Banner sobald Rest im Aus. Run: node scripts/e2e-aus.mjs [BASE]
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
const BASE = process.argv[2] || process.env.BASE || 'https://dart.gemivo.de';
const OUT = process.env.OUT || (process.env.HOME + '/Pictures/dartpro-shots-v2/aus');
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ args: ['--mute-audio'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
await ctx.addInitScript(() => { Element.prototype.requestFullscreen = function () { return Promise.resolve(); }; });
await ctx.addInitScript(() => { window.__DARTPRO_STUMM = true; try { window.speechSynthesis.speak = () => {}; window.speechSynthesis.cancel(); } catch (e) {} }); // STUMM: nie die Mac-Stimme
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', e => errors.push(String(e)));
await page.goto(BASE + '/#/play', { waitUntil: 'domcontentloaded' });
console.log('VERSION:', (await page.request.get(BASE + '/VERSION').then(r => r.text())).trim());
await page.fill('input[data-pi]', 'Kay');
await page.getByRole('button', { name: 'Spiel starten' }).click();
await page.waitForSelector('.padkey', { timeout: 10000 });
const wait = () => page.waitForTimeout(1700);
const key = async (re) => { await page.locator('.padkey.num', { hasText: re }).first().click(); await page.waitForTimeout(150); };
const stats = async () => page.evaluate(() => [...document.querySelectorAll('.pc-row')].map(r => [...r.querySelectorAll('.pc-stat')].map(s => s.querySelector('span').textContent + '=' + s.querySelector('b').textContent).join(' | ')));
const dump = async (tag) => {
  console.log(tag, '| Banner:', JSON.stringify((await page.textContent('#coline')).trim()));
  console.log('  Karten:', JSON.stringify(await stats()));
  console.log('  Scheibe:', (await page.textContent('#miniboard')).replace(/\s+/g, ' ').trim().slice(0, 120));
};
await dump('Start');
await key(/^20$/); await key(/^20$/); await key(/^20$/); await wait();   // Kay: 60
await key(/^20$/); await key(/^1$/); await key(/^5$/); await wait();     // Kay: 26
await dump('nach 1 Runde');
await page.screenshot({ path: OUT + '/1-runde.png' });
// Runterwerfen bis im Aus (Rest <= 170)
for (let v = 0; v < 12; v++) {
  const rest = await page.evaluate(() => Number(document.querySelector('.pc-row .sb-circle-num, .pc-row .num')?.textContent) || 0);
  if (rest && rest <= 170) break;
  for (let d = 0; d < 3; d++) { await key(/^20$/); } await wait();
}
await dump('IM AUS');
console.log('Scheibe-text:', (await page.textContent('#miniboard')).replace(/\s+/g, ' ').match(/Kay.*?Darts \d+/)?.[0], '|', await page.textContent('.mb-avg'));
await page.screenshot({ path: OUT + '/2-aus.png' });
// ein Dart im Aus: Dart-Anzahl steigt, Banner mit 2 uebrigen Darts
await key(/^20$/);
await dump('IM AUS, 1 Dart geworfen');
await wait();
console.log('Fehler:', errors.length ? errors : 'keine');
await browser.close();
