#!/usr/bin/env node
// KAY 17.12.: OFFLINE-Bau fuer die Android-Apps. Alles (App + Caller-Clips) liegt in der APK,
// die WebView liefert es selbst aus (MainActivity faengt die Anfragen ab). Kein Service Worker.
//   node bin/build-app.mjs friends <caller-src>  -> build/friends/www
//   node bin/build-app.mjs store   <caller-src>  -> build/store/www (vorher bin/build-store.mjs)
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const flavor = process.argv[2] || 'friends';
const callerSrc = process.argv[3] || join(root, 'build', 'caller-src');
const out = flavor === 'store' ? join(root, 'build', 'store', 'www') : join(root, 'build', 'friends', 'www');
if (flavor === 'friends') { rmSync(out, { recursive: true, force: true }); mkdirSync(out, { recursive: true }); cpSync(join(root, 'public'), out, { recursive: true }); }
if (!existsSync(join(out, 'index.html'))) throw new Error('www fehlt: ' + out);
// Service Worker raus: Stub raeumt alte Registrierungen + Caches ab
writeFileSync(join(out, 'sw.js'), `// OFFLINE-APP: kein Service Worker noetig, alter wird entfernt
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) await caches.delete(k);
  await self.registration.unregister();
})()));
`);
let idx = readFileSync(join(out, 'index.html'), 'utf8');
idx = idx.replace(/navigator\.serviceWorker\.register\('\/sw\.js'\)/, "Promise.resolve()");
idx = idx.replace('<script src="/flavor.js"></script>', '<script>window.DARTPRO_OFFLINE_APP = true;</script>\n<script src="/flavor.js"></script>');
writeFileSync(join(out, 'index.html'), idx);
// Caller-Clips: friends = alle Sets aus dem Manifest, store = nur Brian (eigenes Manifest)
const mfPath = flavor === 'store' ? join(out, 'caller-manifest.json') : join(callerSrc, 'manifest.json');
const mf = JSON.parse(readFileSync(mfPath, 'utf8'));
const dst = join(out, 'caller'); rmSync(dst, { recursive: true, force: true }); mkdirSync(dst, { recursive: true });
writeFileSync(join(dst, 'manifest.json'), JSON.stringify(mf, null, 1));
for (const d of ['shared', ...mf.sets.map(s => s.id)]) {
  if (existsSync(join(callerSrc, d))) cpSync(join(callerSrc, d), join(dst, d), { recursive: true });
  else console.warn('Set fehlt:', d);
}
console.log('offline-www:', out, flavor);
