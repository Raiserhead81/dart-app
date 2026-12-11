
// PLAY-STORE (KAY 10.12.): Texte kommen aus /js/store.js (LEGAL) — friends = Platzhalter,
// store = die beim Bau eingetragenen echten Angaben.

import { el } from '/js/util.js';
import { LEGAL, isStore } from '/js/store.js';

const IMPRESSUM = [
  ['Angaben gemäß § 5 DDG', LEGAL.address],
  ['Kontakt', 'E-Mail: ' + LEGAL.email],
  ['Verantwortlich für den Inhalt nach § 18 Abs. 2 MStV', LEGAL.name + ', Anschrift wie oben'],
  ['Streitschlichtung', 'Wir sind nicht verpflichtet und nicht bereit, an Streitbeilegungsverfahren vor einer Verbraucherschlichtungsstelle teilzunehmen.'],
];

// STORE: kein Konto, keine Online-Spiele, nichts verlässt das Gerät. Der Kauf laeuft ueber Google.
const DATENSCHUTZ = [
  ['1. Verantwortlicher', (LEGAL.address.startsWith(LEGAL.name) ? LEGAL.address : LEGAL.name + ', ' + LEGAL.address).replace(/\n/g, ', ') + ', E-Mail: ' + LEGAL.email],
  ['2. Daten auf deinem Gerät', 'Alle Spieldaten (Sessions, Statistiken, Einstellungen) werden ausschließlich lokal auf deinem Gerät gespeichert. ' + (isStore() ? 'Es gibt kein Konto und keine Online-Funktion: Spieldaten verlassen dein Gerät nicht.' : 'Ohne Registrierung verlässt kein Datum dein Gerät.')],
  isStore() ? ['3. Kauf über Google Play', 'Der Kauf und die Testwoche werden über dein Google-Konto abgewickelt. Dafür verbindet sich die App mit Google Play. Wir erhalten von Google weder Zahlungsdaten noch deine Kontodaten.'] : ['3. Account / Online-Spiele', 'Wenn du ein Konto anlegst oder Online-Matches spielst, werden Benutzername, Passwort-Hash, Match-Daten und Zeitstempel auf unserem Server (EU, Deutschland) gespeichert, um den Spielbetrieb zu ermöglichen.'],
  ['4. Kein Tracking, keine Werbung', 'Die App verwendet keine Analyse-Tools, keine Werbenetzwerke und keine Third-Party-Tracker.'],
  ['5. Speicherdauer', 'Lokale Daten löschst du jederzeit über „Profil → Daten löschen“ oder durch Deinstallation der App.'],
  ['6. Deine Rechte', 'Du hast Anspruch auf Auskunft, Berichtigung, Löschung, Einschränkung der Verarbeitung, Datenübertragbarkeit und Widerspruch sowie das Recht, dich bei einer Aufsichtsbehörde zu beschweren.'],
  ['7. Kontaktaufnahme', 'Anfragen zur Datenverarbeitung: ' + LEGAL.email]
];

const NUTZUNGS = [
  ['1. Vertrag', 'Mit dem Kauf der Freischaltung (Einmalzahlung) kommt ein Vertrag über die Nutzung der Premium-Funktionen der App mit ' + LEGAL.name + ' zustande. Die Abwicklung des Kaufs und die Zahlung erfolgen über Google Play; dort gelten ergänzend die Nutzungsbedingungen von Google.'],
  ['2. Testwoche', 'Nach der Installation sind alle Funktionen ' + 7 + ' Tage kostenlos nutzbar. Die Testwoche endet automatisch, es fällt kein Kosten an und es muss nichts gekündigt werden.'],
  ['3. Einmaliger Kauf', 'Die Freischaltung ist ein Einmalkauf. Es gibt kein Abo und keine automatische Verlängerung. Der Kauf ist an dein Google-Konto gebunden und kann dort auf weiteren Geräten wiederhergestellt werden.'],
  ['4. Widerruf und Erstattungen', 'Verbraucher haben ein vierzehntägiges Widerrufsrecht. Erstattungen laufen über Google Play (play.google.com → Bestellverlauf).'],
  ['5. Nutzung', 'Die App darf privat, nicht gewerblich weitervertrieben werden. Die Sprachaufnahmen und Grafiken sind urheberrechtlich geschützt.'],
  ['6. Kontakt', LEGAL.name + ', E-Mail: ' + LEGAL.email],
];

export function renderLegal(view, arg) {
  if (arg === 'terms') return renderTerms(view);
  view.className = 'view';
  view.append(
    el('p', { class: 'kicker' }, 'Rechtliches'),
    el('div', { class: 'panel' },
      el('h2', {}, 'Impressum'),
      el('p', { style: 'margin:0 0 12px;font-size:14px;white-space:pre-wrap' }, LEGAL.address.startsWith(LEGAL.name) ? LEGAL.address : (LEGAL.name + '\n' + LEGAL.address)),
      ...IMPRESSUM.filter(([h]) => !/5 DDG/.test(h)).map(([h, t]) => el('div', { class: 'mt' }, el('h3', { style: 'font-size:13px;margin:0 0 4px' }, h), ...t.split('\n').map(l => el('p', { style: 'margin:0;font-size:14px;white-space:pre-wrap' }, l))))
    ),
    el('div', { class: 'panel' },
      el('h2', {}, 'Datenschutzerklärung'),
      ...DATENSCHUTZ.map(([h, t]) => el('div', { class: 'mt' }, el('h3', { style: 'font-size:13px;margin:0 0 4px' }, h), el('p', { style: 'margin:0;font-size:14px' }, t)))
    ),
    el('button', { class: 'btn ghost', onclick: () => { history.back(); } }, 'Zurück')
  );
}

function renderTerms(view) {
  view.className = 'view';
  view.append(
    el('p', { class: 'kicker' }, 'Rechtliches'),
    el('div', { class: 'panel' },
      el('h2', {}, 'Nutzungsbedingungen'),
      ...NUTZUNGS.map(([h, t]) => el('div', { class: 'mt' }, el('h3', { style: 'font-size:13px;margin:0 0 4px' }, h), el('p', { style: 'margin:0;font-size:14px' }, t)))
    ),
    el('a', { class: 'btn ghost', href: '#/paywall' }, 'Zurück')
  );
}
