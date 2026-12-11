// PLAY-STORE (KAY 10.12.): Texte kommen aus /js/store.js (LEGAL) — friends = Platzhalter,
// store = die beim Bau eingetragenen echten Angaben.

import { el } from '/js/util.js';
import { LEGAL, isStore } from '/js/store.js';
import { L } from '/js/core/i18n.js';

function getImpressum() {
  return [
    [L('Angaben gemäß § 5 DDG', 'Information pursuant to § 5 DDG'), LEGAL.address],
    [L('Kontakt', 'Contact'), L('E-Mail: ', 'Email: ') + LEGAL.email],
    [L('Verantwortlich für den Inhalt nach § 18 Abs. 2 MStV', 'Responsible for content (§ 18 (2) MStV)'), LEGAL.name + L(', Anschrift wie oben', ', address as above')],
    [L('Streitschlichtung', 'Dispute Resolution'), L(
      'Wir sind nicht verpflichtet und nicht bereit, an Streitbeilegungsverfahren vor einer Verbraucherschlichtungsstelle teilzunehmen.',
      'We are neither obliged nor willing to participate in dispute resolution proceedings before a consumer arbitration board.'
    )]
  ];
}

function getDatenschutz() {
  const addr = (LEGAL.address.startsWith(LEGAL.name) ? LEGAL.address : LEGAL.name + ', ' + LEGAL.address).replace(/\n/g, ', ');
  return [
    [L('1. Verantwortlicher', '1. Controller'), addr + L(', E-Mail: ', ', Email: ') + LEGAL.email],
    [L('2. Daten auf deinem Gerät', '2. Data on Your Device'), L(
      'Alle Spieldaten (Sessions, Statistiken, Einstellungen) werden ausschließlich lokal auf deinem Gerät gespeichert. ' + (isStore() ? 'Es gibt kein Konto und keine Online-Funktion: Spieldaten verlassen dein Gerät nicht.' : 'Ohne Registrierung verlässt kein Datum dein Gerät.'),
      'All game data (matches, statistics, settings) is stored exclusively on your device. ' + (isStore() ? 'There is no account and no online feature: your game data never leaves your device.' : 'Without an account, no data leaves your device.')
    )],
    isStore()
      ? [L('3. Kauf über Google Play', '3. Purchase via Google Play'), L(
          'Der Kauf der App wird über dein Google-Konto abgewickelt. Die App verbindet sich dafür nicht mit uns; wir erhalten von Google weder Zahlungsdaten noch deine Kontodaten.',
          'The app purchase is handled through your Google account. The app does not contact us for this; we never receive your payment details or Google account data.'
        )]
      : [L('3. Account / Online-Spiele', '3. Account / Online Matches'), L(
          'Wenn du ein Konto anlegst oder Online-Matches spielst, werden Benutzername, Passwort-Hash, Match-Daten und Zeitstempel auf unserem Server (EU, Deutschland) gespeichert, um den Spielbetrieb zu ermöglichen.',
          'If you create an account or play online matches, your username, password hash, match data, and timestamps are stored on our EU server (Germany) to run gameplay.'
        )],
    [L('4. Kein Tracking, keine Werbung', '4. No Tracking, No Ads'), L(
      'Die App verwendet keine Analyse-Tools, keine Werbenetzwerke und keine Third-Party-Tracker.',
      'This app uses no analytics tools, no ad networks, and no third-party trackers.'
    )],
    [L('5. Speicherdauer', '5. Retention'), L(
      'Lokale Daten löschst du jederzeit über „Profil → Daten löschen“ oder durch Deinstallation der App.',
      'You can erase local data at any time under Profile → Delete all data, or by uninstalling the app.'
    )],
    [L('6. Deine Rechte', '6. Your Rights'), L(
      'Du hast Anspruch auf Auskunft, Berichtigung, Löschung, Einschränkung der Verarbeitung, Datenübertragbarkeit und Widerspruch sowie das Recht, dich bei einer Aufsichtsbehörde zu beschweren.',
      'Under GDPR you have the right to access, rectify, erase, restrict processing, data portability, object, and lodge a complaint with a supervisory authority.'
    )],
    [L('7. Kontaktaufnahme', '7. Contact'), L('Anfragen zur Datenverarbeitung: ', 'Privacy inquiries: ') + LEGAL.email]
  ];
}

function getNutzungs() {
  return [
    [L('1. Vertrag', '1. Agreement'), L(
      'Mit dem Kauf der App im Google Play Store kommt ein Vertrag über die Nutzung der App mit ' + LEGAL.name + ' zustande. Die Abwicklung des Kaufs und die Zahlung erfolgen über Google Play; dort gelten ergänzend die Nutzungsbedingungen von Google.',
      'Purchasing the app on Google Play establishes a usage agreement for DartPro with ' + LEGAL.name + '. Purchase and payment are processed via Google Play under Google Play Terms of Service.'
    )],
    [L('2. Einmaliger Kauf', '2. One-Time Purchase'), L(
      'Der Kauf der App ist eine Einmalzahlung. Alle Funktionen sind dauerhaft freigeschaltet. Es gibt kein Abo, keine automatische Verlängerung und keine weiteren Käufe in der App. Der Kauf ist an dein Google-Konto gebunden und kann dort auf weiteren Geräten installiert werden.',
      'The app is a single one-time purchase. All features are unlocked permanently. There is no subscription, no auto-renewal and no further in-app purchases. The purchase is tied to your Google account and can be installed on your other devices.'
    )],
    [L('4. Widerruf und Erstattungen', '4. Refunds'), L(
      'Verbraucher haben ein vierzehntägiges Widerrufsrecht. Erstattungen laufen über Google Play (play.google.com → Bestellverlauf).',
      'Consumers have a 14-day right of withdrawal. Refunds are handled through Google Play (play.google.com → Order history).'
    )],
    [L('5. Nutzung', '5. License'), L(
      'Die App darf privat, nicht gewerblich weitervertrieben werden. Die Sprachaufnahmen und Grafiken sind urheberrechtlich geschützt.',
      'The app is licensed for personal, non-commercial use. Voice recordings and graphics are protected by copyright.'
    )],
    [L('6. Kontakt', '6. Contact'), LEGAL.name + L(', E-Mail: ', ', Email: ') + LEGAL.email]
  ];
}

export function renderLegal(view, arg) {
  if (arg === 'terms') return renderTerms(view);
  const IMPRESSUM = getImpressum();
  const DATENSCHUTZ = getDatenschutz();
  view.className = 'view';
  view.append(
    el('p', { class: 'kicker' }, L('Rechtliches', 'Legal')),
    el('div', { class: 'panel' },
      el('h2', {}, L('Impressum', 'Legal Notice')),
      el('p', { style: 'margin:0 0 12px;font-size:14px;white-space:pre-wrap' }, LEGAL.address.startsWith(LEGAL.name) ? LEGAL.address : (LEGAL.name + '\n' + LEGAL.address)),
      ...IMPRESSUM.filter(([h]) => !/5 DDG/.test(h)).map(([h, t]) => el('div', { class: 'mt' }, el('h3', { style: 'font-size:13px;margin:0 0 4px' }, h), ...t.split('\n').map(l => el('p', { style: 'margin:0;font-size:14px;white-space:pre-wrap' }, l))))
    ),
    el('div', { class: 'panel' },
      el('h2', {}, L('Datenschutzerklärung', 'Privacy Policy')),
      ...DATENSCHUTZ.map(([h, t]) => el('div', { class: 'mt' }, el('h3', { style: 'font-size:13px;margin:0 0 4px' }, h), el('p', { style: 'margin:0;font-size:14px' }, t)))
    ),
    el('button', { class: 'btn ghost', onclick: () => { history.back(); } }, L('Zurück', 'Back'))
  );
}

function renderTerms(view) {
  const NUTZUNGS = getNutzungs();
  view.className = 'view';
  view.append(
    el('p', { class: 'kicker' }, L('Rechtliches', 'Legal')),
    el('div', { class: 'panel' },
      el('h2', {}, L('Nutzungsbedingungen', 'Terms of Use')),
      ...NUTZUNGS.map(([h, t]) => el('div', { class: 'mt' }, el('h3', { style: 'font-size:13px;margin:0 0 4px' }, h), el('p', { style: 'margin:0;font-size:14px' }, t)))
    ),
    el('a', { class: 'btn ghost', href: '#/paywall' }, L('Zurück', 'Back'))
  );
}
