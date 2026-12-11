#!/usr/bin/env node
// KAY 10.12.: PLAY-STORE-Bau der Web-App. Kopiert public/ nach build/store/www und
// schreibt die Geschmacks-Richtung um: flavor.js = 'store' (+ Rechtstexte), eigenes
// Manifest, eigenes Stimm-Set (nur Brian + Geraetestimme). Der friends-Bau bleibt unberuehrt.
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const cfgPath = join(root, 'store-android', 'config.json');
const cfg = existsSync(cfgPath) ? JSON.parse(readFileSync(cfgPath, 'utf8')) : {};
const out = join(root, 'build', 'store', 'www');

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
cpSync(join(root, 'public'), out, { recursive: true });

// Store hat eigne Version (unabhaengig von der Freunde-Version); SW-Cache wechselt mit jedem Build.
const version = readFileSync(join(root, 'store-android', 'VERSION'), 'utf8').trim();
writeFileSync(join(out, 'VERSION'), version + '\n');
writeFileSync(join(out, 'flavor.js'), `// STORE-BAU ${version}: Play-Store-Version (bin/build-store.mjs)
window.DARTPRO_FLAVOR = 'store';
window.DARTPRO_CONFIG = ${JSON.stringify({
  legalName: cfg.legalName || '', legalAddress: cfg.legalAddress || '', legalEmail: cfg.legalEmail || ''
}, null, 2)};
`);
const mf = JSON.parse(readFileSync(join(out, 'manifest.json'), 'utf8'));
writeFileSync(join(out, 'manifest.json'), JSON.stringify({
  ...mf,
  name: 'DartPro – Dart Scorer & Caller',
  description: 'Dart scorer with TV studio caller, checkout routes, weekly stats and practice drills.',
  start_url: '/?src=app'
}, null, 2));
// Index-HTML fuer Store: neutraler Titel & Boot-Hinweis (kein DE-Flash auf EN-Geraeten; app.js setzt DE/EN sofort)
const idx = readFileSync(join(out, 'index.html'), 'utf8')
  .replace(/<title>[^<]*<\/title>/, '<title>DartPro – Dart Scorer &amp; Caller</title>')
  .replace('id="boot-hint">lädt…</div>', 'id="boot-hint">…</div>');
writeFileSync(join(out, 'index.html'), idx);
// Stimm-Set: nur Brian (kommerziell freigegeben). Geraetestimme haengt die App selbst an.
writeFileSync(join(out, 'caller-manifest.json'), JSON.stringify({ sets: [
  { id: 'elevenlabs-brian', label: 'Brian (Deep Caller)', provider: 'elevenlabs', langs: ['en', 'de'], full: true, complete: true }
] }, null, 2));
// Versions-Stempel im Service Worker (gleiche Version wie friends)
const sw = readFileSync(join(out, 'sw.js'), 'utf8');
writeFileSync(join(out, 'sw.js'), sw.replace(/__VERSION__/g, version).replace(/const VERSION = [^;]+;/, `const VERSION = 'store-${version.replace(/\./g, '-')}-${Date.now()}';`));
console.log('store-www:', out, '| Version', version, '| Rechtstexte:', cfg.legalName ? 'vorhanden' : 'FEHLEN (store-android/config.json)');
