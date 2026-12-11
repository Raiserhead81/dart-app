// Geschmacks-Richtungen (KAY 10.12.): 'friends' = dart.gemivo.de (Kay + Freunde, mit
// Spass-Caller + Kamera), 'store' = Google-Play-Version (sauberer Caller, keine Kamera,
// kein Netzwerk, 7 Tage Test dann Einmalkauf). Quelle: /flavor.js (wird beim Store-Bau
// umgeschrieben, bin/build-store.mjs) — damit bleibt EIN Code fuer beide Apps.
// Ohne window (Tests/Node) = friends. Gelesen wird JEDES MAL frisch: Tests koennen die Flavor umschalten.
import { L } from '/js/core/i18n.js';

const w = () => (typeof window !== 'undefined' ? window : {});
export const FLAVOR = () => w().DARTPRO_FLAVOR || 'friends';
export const isStore = () => FLAVOR() === 'store';
export const CONFIG = () => w().DARTPRO_CONFIG || {};

export const TRIAL_DAYS = 7;
const PRODUCT = 'dartpro_premium';

// Rechtstexte: bis Kay sie ausfuellt, klar markierte Platzhalter (nie stumm leer).
export const LEGAL = {
  get name() { return CONFIG().legalName || '[NAME]'; },
  get address() { return CONFIG().legalAddress || '[STRASSE NR.]\n[PLZ ORT]\nDeutschland'; },
  get email() { return CONFIG().legalEmail || '[E-MAIL]'; }
};

// ---------- Lizenz (Store): Testwoche + Einmalkauf ----------
// Bridge: window.DartProNative (Android, bin/../store-android). Ohne Bridge (Browser,
// Freunde-Version) gilt die Lizenz als freigeschaltet.
// Browser-Test ohne Bridge: Testwoche ab erster Nutzung (localStorage), damit die
// Store-Variante auch im Browser nie dauerhaft versperrt ist.
const TRIAL_KEY = 'dartpro-trial-start';
function browserDefault() {
  let start = 0;
  try { start = +localStorage.getItem(TRIAL_KEY) || 0; if (!start) { start = Date.now(); localStorage.setItem(TRIAL_KEY, String(start)); } } catch (e) { start = Date.now(); }
  return { premium: false, trial: Date.now() < start + TRIAL_DAYS * 86400000, trialEndsAt: start + TRIAL_DAYS * 86400000, price: null };
}
let cached = { premium: true, trial: true, daysLeft: 99, price: null, locked: false };

function adopt(raw) {
  try {
    const s = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (!s || typeof s !== 'object') return cached;
    const daysLeft = Math.max(0, Math.ceil((Number(s.trialEndsAt) - Date.now()) / 86400000));
    cached = { premium: !!s.premium, trial: !!s.trial, daysLeft, price: s.price || null, locked: !s.premium && !s.trial };
  } catch (e) { /* ungueltig -> behalten */ }
  return cached;
}

// Native ruft das nach Kauf, Restore und jedem App-Weckruf
let forced = false; // fuer Browser/E2E: einmal gesetzter Stand wird nicht mehr vom Timer ueberschrieben
export function receiveLicense(raw) { forced = true; return adopt(raw); }
if (typeof window !== 'undefined') window.__dartproLicense = receiveLicense;

export async function licenseState() {
  if (!isStore()) { cached = { premium: true, trial: true, daysLeft: 99, price: null, locked: false }; return cached; }
  const n = window.DartProNative;
  if (n) { try { adopt(n.getState()); } catch (e) { /* Bridge defekt -> letzter Stand */ } }
  else if (!forced) adopt(browserDefault());
  return cached;
}

// Nach jedem beendeten Spiel: nativer Review-Prompt (entscheidet selbst, ob er fragt).
export function nativeMatchFinished() {
  const n = window.DartProNative;
  if (n && isStore()) { try { n.matchFinished && n.matchFinished(); } catch (e) { /* egal */ } }
}

export function buyPremium() {
  const n = window.DartProNative;
  if (n && isStore()) { try { n.purchase(); } catch (e) { /* egal */ } }
}
export function restorePurchase() {
  const n = window.DartProNative;
  if (n && isStore()) { try { n.restore(); } catch (e) { /* egal */ } }
}
export { PRODUCT };

// ---------- Paywall ----------
export async function renderPaywall(view) {
  const { el } = await import('/js/util.js');
  const st = await licenseState();
  view.className = 'view';
  const price = st.price || L('4,99 €', '€4.99');
  // Freiwillig waehrend der Testwoche geoeffnet: kein Sperr-Spruch, und zurueck geht auch.
  const early = !!(st.trial && !st.locked && !st.premium);
  view.append(
    el('div', { class: 'panel paywall', role: 'dialog', 'aria-label': L('DartPro freischalten', 'Unlock DartPro') },
      el('div', { class: 'pw-icon' }, el('span', { class: 'pw-target' })),
      el('p', { class: 'kicker' }, 'DartPro'),
      el('h1', { class: 'pw-h' }, early ? L('DartPro freischalten', 'Unlock DartPro') : L('Die Testwoche ist um', 'Your 7-day trial has ended')),
      el('p', { class: 'pw-lead' }, L('Schalte DartPro einmal frei: kein Abo, keine Werbung, keine weiteren Kosten.', 'Unlock DartPro once: no subscription, no ads, no extra costs.')),

      el('div', { class: 'pw-btn', role: 'button', tabindex: '0', onclick: buyPremium, onkeydown: e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); buyPremium(); } } },
        el('span', { class: 'num' }, price), el('span', {}, L('einmalig freischalten', 'one-time unlock'))),
      el('button', { class: 'btn ghost wide', onclick: restorePurchase }, L('Kauf wiederherstellen', 'Restore purchase')),
      ...(early ? [el('button', { class: 'btn ghost wide', onclick: () => { location.hash = '#/home'; } }, L('Weiter testen', 'Keep trying'))] : []),

      el('div', { class: 'pw-facts' },
        ...[
          ['X01, Cricket, Cut-Throat, Halve-It, Killer', L('Alle Spielformen, 1 bis 4 Spieler', 'All game modes, 1 to 4 players')],
          [L('TV-Caller', 'TV Caller'), L('180, Game Shot und No Score wie im Fernsehen', '180, Game Shot and No Score like on TV')],
          [L('Statistik & Training', 'Stats & Training'), L('Dreierschnitt, Trefferbild, Wochenplan', '3-dart average, hit map, weekly plan')],
          [L('Kein Abo', 'No Subscription'), L('Einmal zahlen, für immer nutzen. Spiele bleiben auf dem Gerät', 'Pay once, keep forever. All matches stay on your device')]
        ].map(([a, b]) => el('div', { class: 'pw-fact' }, el('b', {}, a), el('span', {}, b)))),

      el('div', { class: 'pw-legal' },
        el('span', {}, L('Einmaliger In-App-Kauf über Google Play. Kein Abo, keine automatische Verlängerung.', 'One-time in-app purchase via Google Play. No subscription, no auto-renewal.')),
        el('a', { href: '#/legal' }, L('Impressum & Datenschutz', 'Legal & Privacy')))
    )
  );
}
