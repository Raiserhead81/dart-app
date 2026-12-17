// DartPro App-Kern: State, Router, Boot.

import { applyTheme, getTheme } from '/js/theme.js';
import { isStore, licenseState } from '/js/store.js';
import { renderPaywall } from '/js/store.js';
import { L, getLang } from '/js/core/i18n.js';
import { load, persist } from '/js/core/storage.js';
import { configureCaller } from '/js/caller-voice.js';
import { startUpdateWatcher } from '/js/update.js';
import { getAuth } from '/js/api.js';
import { autoSync } from '/js/sync.js';
import { renderHome } from '/js/views/home.js';
import { renderPlay } from '/js/views/play.js';
import { renderOnlineMatch } from '/js/views/onlinematch.js';
import { renderTraining } from '/js/views/training.js';
import { renderStats } from '/js/views/stats.js';
import { renderLegal } from '/js/views/legal.js';
import { renderCamera } from '/js/views/camera.js';
import { renderProfile } from '/js/views/profile.js';
import { renderOnline } from '/js/views/online.js';

export const store = {
  state: load(),
  save() {
    persist(this.state);
    if (this.state.settings?.caller) configureCaller(this.state.settings.caller);
  }
};
window.__DARTPRO = store; // Debug/E2E-Hook

export function activePlayer() {
  return store.state.activeProfile || store.state.profiles[0]?.name || L('Spieler 1', 'Player 1');
}

export function applyNavLang() {
  document.documentElement.lang = getLang();
  document.title = L('DartPro — Scoreboard & Fortschritt', 'DartPro — Dart Scorer & Caller');
  const labels = {
    home: L('Start', 'Home'),
    play: L('Spielen', 'Play'),
    training: L('Training', 'Training'),
    stats: L('Statistik', 'Stats'),
    online: L('Netzwerk', 'Online'),
    profile: L('Profil', 'Profile')
  };
  document.querySelectorAll('.rail a[data-nav]').forEach(a => {
    const sp = a.querySelector('span');
    if (sp && labels[a.dataset.nav]) sp.textContent = labels[a.dataset.nav];
  });
}

const routes = {
  home: renderHome,
  play: renderPlay,
  training: renderTraining,
  stats: renderStats,
  online: renderOnline,
  profile: renderProfile,
  match: renderOnlineMatch,
  legal: renderLegal,
  camera: renderCamera,
  paywall: renderPaywall
};

function currentRoute() {
  const h = location.hash.replace(/^#\/?/, '');
  const [name, ...rest] = h.split('/');
  // STORE: Netzwerk + Kamera gibt es dort nicht -> Start
  const name2 = (isStore() && ['online', 'match', 'camera'].includes(name)) ? 'home' : name;
  return { name: routes[name2] ? name2 : 'home', arg: rest.join('/') };
}

export function navigate(hash) { location.hash = hash; }

let renderSeq = 0;
export async function rerender() {
  const seq = ++renderSeq;
  applyNavLang();
  const { name, arg } = currentRoute();
  const view = document.getElementById('view');
  view.innerHTML = '';
  // Spiel-Klassen/-Inline-Styles nicht in andere Tabs mitschleppen
  view.className = 'view';
  document.getElementById('heatoverlay')?.remove();
  view.removeAttribute('style');
  document.querySelectorAll('.rail a[data-nav]').forEach(a => {
    a.classList.toggle('active', a.dataset.nav === name);
  });
  // STORE: nach der Testwoche nur noch die Paywall (kein Durchklicken auf andere Seiten)
  const locked = isStore() && (await licenseState()).locked;
  if (locked) for (const a of document.querySelectorAll('.rail a')) a.classList.remove('active');
  // Waehrend des await kann ein zweiter rerender gestartet sein: nur der neueste rendert.
  if (seq !== renderSeq) return;
  const render = locked ? renderPaywall : routes[name];
  Promise.resolve(render(view, arg)).catch(err => {
    view.innerHTML = '';
    view.append(Object.assign(document.createElement('div'), {
      className: 'panel', textContent: L('Fehler beim Rendern: ', 'Render error: ') + err.message
    }));
    console.error(err);
  }).then(() => requestAnimationFrame(fitGameScreen));
  window.scrollTo({ top: 0 });
}

// KAY 05.12.: Spielscreen OHNE Scrollen und IMMER volle Breite.
// Frueher wurde der ganze Screen per scale() verkleinert -> bei 2-4 Spielern schmal mit
// breiten Raendern. Jetzt: Tastenhoehe (--kh) passt sich an die freie Hoehe an (waechst
// bei Platz, schrumpft bei Bedarf), danach Kompakt-Karten; scale() nur als letzter Notnagel.
export function fitGameScreen() {
  // Inline-Reste IMMER zuruecksetzen (sonst blieb scale() nach dem Spiel an #view haengen
  // und Setup/Statistik/Profil waren schmal)
  const v = document.getElementById('view');
  if (v) {
    v.style.transform = ''; v.style.transformOrigin = ''; v.style.marginBottom = ''; v.style.minHeight = '';
    v.style.removeProperty('--kh'); v.classList.remove('compact', 'ultra');
  }
  const g = document.querySelector('.view-game');
  // 13.12.: im Spiel (alle Modi, auch Trainingsspiel) ist die untere Leiste weg, das X oben ist der Ausweg.
  // Die Klasse schaltet das per CSS; auf Breitbild bleibt die Seitenleiste stehen.
  document.documentElement.classList.toggle('im-spiel', !!g);
  if (!g) return;
  const rail = document.querySelector('.rail');
  // Breitbild: Rail ist eine Seitenleiste (hoch statt breit) und nimmt unten keinen Platz weg
  const railFixed = rail && getComputedStyle(rail).position === 'fixed' && rail.offsetWidth > rail.offsetHeight;
  const pad = g.querySelector('#pad');
  if (!pad) return;
  pad.style.marginTop = '';
  // Mini-Trefferbild nimmt nur den Platz, der uebrig bleibt -> erst ohne messen
  const mb = g.querySelector('#miniboard');
  if (mb) { mb.style.display = 'none'; mb.style.height = ''; }
  const gf = g.querySelector('#gfocus');
  if (gf) { gf.style.display = 'none'; gf.style.height = ''; }
  // Unterkante des Pads (natuerliche Hoehe, ohne min-height-Streckung) gegen Rail-Oberkante
  // Grenze in Dokument-Koordinaten (ohne Scroll): Viewport-Hoehe minus feste Leiste
  // ohne Leiste (im Spiel ausgeblendet oder Seitenleiste): 12px Luft zum unteren Rand
  const limit = () => window.innerHeight - (railFixed ? rail.offsetHeight + 6 : 12);
  const over = () => {
    g.style.setProperty('min-height', '0px', 'important');
    const pb = pad.getBoundingClientRect().bottom + window.scrollY;
    g.style.removeProperty('min-height');
    return pb - limit();
  };
  const ROWS = Number(pad.dataset.rows) || 7, BASE = 56, MIN = 38, MAX = 70, TOL = 3;
  const tryKh = () => {
    g.style.setProperty('--kh', BASE + 'px');
    const o = over();
    let kh = Math.max(MIN, Math.min(MAX, Math.floor(BASE - o / ROWS)));
    g.style.setProperty('--kh', kh + 'px');
    // 2. Durchgang: Rest-Abweichung nachregeln (Zeilen schrumpfen nicht ganz linear)
    const o2 = over();
    kh = Math.max(MIN, Math.min(MAX, Math.floor(kh - o2 / ROWS)));
    g.style.setProperty('--kh', kh + 'px');
    return over();
  };
  let o = tryKh();
  // Ab 2 Spielern immer kompakt (Name + Wuerfe + Rest in einer Zeile)
  if (o > TOL || g.querySelectorAll('.pc-row').length >= 3) { g.classList.add('compact'); o = tryKh(); }
  if (o > TOL) { g.classList.add('ultra'); o = tryKh(); }
  // Platz uebrig (z. B. 1 Spieler): Tastenfeld an den unteren Rand, Luft darueber
  if (o < -TOL) {
    let frei = Math.round(-o);
    // 2 Spieler: Tasten etwas flacher machen, damit ein Mini-Board dazwischen passt
    if (mb && frei < 130 && g.querySelectorAll('.pc-row').length <= 2) {
      const kh0 = parseFloat(g.style.getPropertyValue('--kh')) || BASE;
      const kh1 = Math.max(50, kh0 - Math.ceil((130 - frei) / ROWS));
      g.style.setProperty('--kh', kh1 + 'px');
      frei = Math.round(-over());
      if (frei < 64) { g.style.setProperty('--kh', kh0 + 'px'); frei = Math.round(-over()); } // KAY 17.12.: Mini-Statistik passt sich an (fitMiniboard), 64 px reichen
    }
    if (mb && frei >= 64) {
      // Board in die Luecke (Abstaende oben/unten: 8px)
      mb.style.display = 'flex';
      mb.style.height = (frei - 16) + 'px';
      mb.classList.toggle('tight', frei < 150);
      const rest = over();
      if (rest < -TOL) { const mt = parseFloat(getComputedStyle(pad).marginTop) || 0; pad.style.setProperty('margin-top', Math.round(mt - rest) + 'px', 'important'); }
      else if (rest > TOL) mb.style.height = Math.max(0, frei - 16 - rest) + 'px';
    } else if (frei > TOL) {
      // KAY 13.12.: ohne Mini-Board (Cricket, Halve-It, Killer) erst die Tasten wachsen lassen statt leerer Flaeche
      if (!mb || mb.style.display === 'none') {
        const kh0 = parseFloat(g.style.getPropertyValue('--kh')) || BASE;
        const MAXG = ROWS <= 2 ? 92 : 78;
        const kh1 = Math.min(MAXG, Math.floor(kh0 + frei / ROWS));
        if (kh1 > kh0) { g.style.setProperty('--kh', kh1 + 'px'); frei = Math.round(-over()); }
      }
      if (gf && frei >= 96) {
        gf.style.display = 'flex';
        gf.style.height = (frei - 12) + 'px';
        frei = Math.round(-over());
        if (frei < -TOL) { gf.style.height = Math.max(0, parseFloat(gf.style.height) + frei) + 'px'; frei = Math.round(-over()); }
      }
      const mt = parseFloat(getComputedStyle(pad).marginTop) || 0;
      pad.style.setProperty('margin-top', Math.round(mt + frei) + 'px', 'important');
    }
  }
  if (o > TOL) {
    g.style.setProperty('min-height', '0px', 'important');
    const h = g.scrollHeight;
    const f = Math.max(0.6, Math.round((h - o) / h * 1000) / 1000);
    g.style.transformOrigin = 'top center';
    g.style.transform = `scale(${f})`;
    g.style.marginBottom = `-${Math.round(h * (1 - f))}px`;
  }
}
window.addEventListener('resize', fitGameScreen);
// KAY 05.12.: erst nach Webfont/finaler Kartenhoehe sauber messen (sonst ~30px Luecke ueber der Leiste)
if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => fitGameScreen());
if (window.ResizeObserver) {
  let roT = 0;
  const ro = new ResizeObserver(() => { cancelAnimationFrame(roT); roT = requestAnimationFrame(() => { if (document.querySelector('.view-game')) fitGameScreen(); }); });
  new MutationObserver(() => { const sc = document.getElementById('scorecards'); if (sc && !sc.__ro) { sc.__ro = 1; ro.observe(sc); } }).observe(document.body, { childList: true, subtree: true });
}
window.addEventListener('orientationchange', fitGameScreen);

// Boot-Hint entfernen, sobald die App das erste Mal gerendert hat
rerender();
const bootHint = document.getElementById('boot-hint');
if (bootHint) bootHint.remove();
applyTheme(getTheme());
const bootCss = document.getElementById('bootcss');
if (bootCss) bootCss.remove();

window.addEventListener('hashchange', rerender);

// NATIVE-APK (Store + privat): Zurueck-Taste. Nicht auf dem Start -> zurueck zum Start; sonst App beenden.
if (isStore() || window.DartProNative) {
  window.__dartproBack = () => {
    const h = location.hash || '#/home';
    if (h === '#/home' || h === '#') return false;
    location.hash = '#/home';
    return true;
  };
}

// Speichern bei Verlassen warnen, solange ein Spiel laeuft (verhindert versehentliches Swipe-Close)
const IST_WEBVIEW_APP = /; wv\)/.test(navigator.userAgent);
if (!IST_WEBVIEW_APP) {
  window.addEventListener('beforeunload', (e) => {
    if (window.__DARTPRO_SESSION_ACTIVE) { e.preventDefault(); e.returnValue = ''; }
  });
}

configureCaller(store.state.settings?.caller || {});
// Stim-Migration: unvollstaendiges Set im Storage -> einmalig auf elevenlabs-brian
import('/js/caller-voice.js').then(async m => {
  await m.loadCallerManifest();
  if (store.state.settings?.caller?.voiceSet && !m.isVoiceSetComplete(store.state.settings.caller.voiceSet)) {
    store.state.settings.caller.voiceSet = 'elevenlabs-brian';
    store.state.settings.caller.voiceMigrated = true;
    persist(store.state);
    configureCaller(store.state.settings.caller);
    rerender();
  }
  // KAY: Warmup erst nach dem Boot starten (frisst sonst die Bandbreite des App-Ladens)
  setTimeout(() => m.warmClipCache(6), 8000);
});

// KAY-NEU: "Als App installieren" — Install-Prompt global fangen (Android/Chrome).
window.__installEvt = null;
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); window.__installEvt = e; rerender(); });
window.addEventListener('appinstalled', () => { window.__installEvt = null; store.state.settings.installed = true; store.save(); rerender(); });

// KAY: App GLOBAL im Vollbild — erste User-Geste geht in den Fullscreen (Browser
// verlangt eine Geste dafuer). Einmalig, drueckt Kay Esc, bleibt es aus. iOS-PWA:
// kein requestFullscreen, laeuft eh standalone (Manifest display:fullscreen fuer Android).
document.addEventListener('pointerdown', function fsOnce() {
  if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
    document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => {});
  }
}, { once: true, capture: true });
if (isStore()) {
  // Store: Kamera-/Netzwerk-Eintraege aus der Leiste, Lizenz nach jedem Weckruf neu holen
  document.querySelectorAll('.rail a[data-nav]').forEach(a => { if (['online'].includes(a.dataset.nav)) a.remove(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { licenseState().then(st => { if (st.locked || window.__pwWas) rerender(); }); } });
}
startUpdateWatcher(60000);
if (!isStore() && getAuth() && getAuth().token) autoSync('start');
rerender();
