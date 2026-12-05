# HANDOVER an GLM: DartPro auf 10/10 (Stand 05.12.2026)

Auftraggeber: Kay. Bauen: GLM. Abnahme: Claude prüft am Ende (siehe "Abnahme").
Sprache in der App: Deutsch, locker, **keine Gedankenstriche** (– oder —) in UI-Texten, Komma oder Punkt nehmen.

## 1. Was DartPro ist

- Dart-Scoreboard-App, live: https://dart.gemivo.de, Android-App (WebView-APK) de.gemivo.dart v9.
- Repo: `~/dart-app` (GitHub Raiserhead81/dart-app, Branch main).
- Frontend: statisches ES-Module-PWA in `public/` (kein Build-Framework). Kernlogik in `src/*.js`, wird per `npm run sync` nach `public/js/core/` kopiert (Deploy macht das automatisch). **Nie `public/js/core/*` direkt ändern, immer `src/`.**
- API: Express + node:sqlite in `server/` (systemd `dart-app-api`, Port 3121, DB `/opt/dart-app-api/server/data/dart.db` auf gemivo).
- Tests: Vitest, `npx vitest run` (219 Tests). `tests/board-echtheit.test.js > TV mit buntem Rauschen` ist **wacklig** (Zufallsrauschen, misst mal 61 statt <60). Das ist Aufgabe 7.

## 2. Pflicht-Regeln (Kay)

1. **Lock vor Arbeit:** `~/bin/agent-lock acquire dart-app 3h "GLM 10/10"`, am Ende `~/bin/agent-lock release dart-app`. APK-Arbeit am Server: `ssh -i ~/.ssh/gemivo root@116.203.204.226 'agent-lock acquire dart-apk 1h "..."'`.
2. **Nie löschen** ohne Kays OK (Dateien, DB-Zeilen, Branches). Kein `push --force`, kein `reset --hard`.
3. **Keine Live-DB-Eingriffe** (users, sessions, Passwörter). Nur über API-Code + Tests.
4. Nach jedem fertigen Block: Tests grün (bis auf den bekannten wackligen Test), `bash bin/deploy.sh`, commit + push auf main.
5. Farbwelt **Grün-Gold-Creme**, NIE Navy/Blau-Weiß. Nie helle Schrift auf Gold (Kay: "weiß auf gold nicht lesbar").

## 3. Design-System (muss überall gelten)

| Rolle | Dunkel | Hell |
|---|---|---|
| Hintergrund | `#0c1712` | `#f4efe2` |
| Karte | Verlauf `#13241b → #0f1d16`, Rand `#1d3326` | `#fffdf7`, Rand `#e6dcc4` |
| Schrift | `#f3ecdb` | `#15271d` |
| Neben-Schrift | `#aab09f` / Labels `#8a917f` | `#5c6858` / `#5f6857` |
| Gold-Fläche (Buttons, Chips an) | Verlauf `#e2c78f → #c9ab72`, Schrift `#1a160c` | gleich |
| Gold als Schrift | `#e2c78f` / `#c9ab72` | `#85621f` |
| Linien | Haarlinien `rgba(255,255,255,.06)` | `#ece3cd` |

- Schrift: **Manrope** (lokal `/fonts/manrope.woff2`), Zahlen tabular. Labels: 8.5 bis 11px, UPPERCASE, letter-spacing .12 bis .16em.
- Radien: Karten 18 bis 20px, Tasten 14px, Chips 12px. Keine Kästen in Kästen, lieber Haarlinien.
- Vorlage für "edel": der X01-Spielscreen (`.pc-row`, `.padgrid7`, `.statusline`, `.miniboard` in `public/css/app.css`, Abschnitt "v4: EDEL").
- **Hell-Modus wird generiert:** `bin/gen-light.js` macht aus `app.css` die Datei `public/css/light.css` (Präfix `:where(html.light)`, Farbtabelle in `public/js/theme.js` → `LIGHT_MAP`, Akzent nach Rolle über `lightDecl`). Neue Farben, die es noch nicht gibt, in `LIGHT_MAP` ergänzen. Handgemachte Hell-Details in `public/css/light-extra.css`. **`light.css` nie von Hand ändern.** Inline-Farben in JS werden im Hell-Modus per MutationObserver übersetzt; neue Inline-Farben deshalb nur aus der Palette oben nehmen.

## 4. Aufgaben (in dieser Reihenfolge)

### A1 Cricket-Screen im neuen Look
- Dateien: `public/js/views/cricket-ui.js`, Cricket-Teil in `public/js/views/play.js`, CSS.
- Gleiche Optik wie X01: Spielerzeilen mit Haarlinien, Statuszeile mit Goldpunkt, 7er-Tastenfeld + Reihe 0 · DOUBLE · TRIPLE · ZURÜCK (wiederverwenden: `buildPad`). Markierungen (/, X, Ⓧ) in Gold.
- Muss ohne Scrollen auf 360x752 passen bei 2 bis 4 Spielern (`fitGameScreen` in `public/js/app.js` nutzen).
- Abnahme: Cricket mit 2 und 4 Spielern spielbar, kein Scroll, Kontrast 0 Befunde.

### A2 Startseite (Home) mit Kacheln
- Neue Route `#/home` als Start (`routes` in `public/js/app.js`), Rail-Eintrag "Start" ganz links.
- Große Kachel "Neues Spiel" (Dart-Grafik als SVG, Gold), darunter 2-spaltig: Training, Statistik, Netzwerk, Profil.
- Darüber eine KPI-Zeile aus echten Daten (`store.state.games`, `src/stats.js`): 3-Dart-Ø der letzten 7 Tage, beste Aufnahme, 180er gesamt. Ohne Spiele: freundlicher Leerzustand statt 0-Werten.
- Läuft ein Spiel (`store.state.session`): Kachel "Spiel fortsetzen" ganz oben.
- Abnahme: Kacheln sauber in beiden Modi, keine Fake-Zahlen.

### A3 Kurz-Einführung (Onboarding) beim ersten Start
- 3 Karten (Wischen oder Weiter): 1. Punkte tippen (Tastenfeld, DOUBLE/TRIPLE gilt für einen Wurf), 2. Trefferbild + Zahlen im Spiel, 3. Freunde und Online.
- Nur einmal (`localStorage` Schlüssel `dartpro-onboarded`), "Überspringen" immer sichtbar. Im Profil: "Einführung nochmal zeigen".

### A4 Statistik-Tiefe
- In `public/js/views/stats.js` + `src/stats.js`:
  - **First-9-Ø** (Daten gibt es schon: `results[].first9` in `src/result.js`).
  - **Doppel-Quote** neu und echt: `results[].doubles` = { hits, attempts } (seit 05.12. aus `visit.atDouble`, siehe `src/x01.js`). Anzeige "Doppel 23 % (7/30)".
  - **Doppel je Feld:** Welche Doppel werden getroffen (D20, D16, D8 …). Dafür `boardThrows` mit `atD` nutzen. Wenn Daten fehlen, dann `src/x01.js` / `src/result.js` sauber erweitern + Test.
  - **Formkurve:** 3-Dart-Ø je Spiel der letzten 20 Spiele als Linie (vorhandene `public/js/charts.js` nutzen, Farben aus der Palette).
- Abnahme: Werte stimmen mit einem selbst gespielten Testspiel überein (in einem Vitest-Test nachrechnen).

### A5 Automatische Cloud-Sicherung
- `public/js/sync.js` → `syncNow()` gibt es, läuft aber nur per Knopf im Netzwerk-Tab.
- Neu: automatisch nach jedem gespeicherten Spiel (`addGame`) und beim App-Start, wenn eingeloggt. Leise, kein Toast bei Erfolg, nur bei Fehler dezent. Im Profil: "Zuletzt gesichert: vor 3 Min".
- Fehler nie blockierend, Offline erlaubt (beim nächsten Start nachholen).

### A6 Einheitlicher edler Look in ALLEN Tabs
- Setup (Spielen), Training, Statistik, Netzwerk, Profil auf das Niveau des X01-Spielscreens bringen: Haarlinien statt dicker Rahmen, ruhige Karten, Labels wie oben, Gold sparsam.
- Spieler-Setup: Freunde-Chips, Namensfelder, "Spiel starten" bleiben unten erreichbar.
- Keine Gedankenstriche, keine Platzhalter, keine abgeschnittenen Texte.

### A7 Wackligen Test stabil machen
- `tests/board-echtheit.test.js > TV mit buntem Rauschen`: Zufall durch festen Seed ersetzen (eigener kleiner PRNG im Test), **nicht** die Schwelle im Kamera-Code ändern.

## 5. Bekannte Fallen

- **Spezifität im Hell-Modus:** Präfix muss `:where(html.light)` bleiben, sonst schlägt `.chip` die Regel `.chip.on`.
- **fitGameScreen** misst Pad-Unterkante gegen die Rail. Freie Höhe bekommt `#miniboard` (ab 96px), sonst wird das Pad per margin-top nach unten verankert. Neue Elemente im Spielscreen dürfen die Höhe nicht unkontrolliert ändern.
- **Router** (`rerender` in app.js) setzt `#view` Klasse/Style zurück. Verzögerte Timer im Spiel prüfen die Route (`doThrow`-Guard), so beibehalten.
- **padMode** startet bei jedem `buildPad` in Single.
- **SVG:** `filter` auf `<circle>` erzeugt eckigen Schimmer, vermeiden.
- **Service Worker:** neue statische Dateien in `public/sw.js` Precache-Liste eintragen. Deploy stempelt Version automatisch.
- **APK** (`/opt/dart-webview-apk` auf gemivo) braucht für Web-Änderungen KEIN Rebuild. JS-Brücke `window.DartProNative.setTheme('light'|'dark')`.
- `src/` ändern, nicht `public/js/core/`.

## 6. Prüfwerkzeuge (im Repo, `tools/`)

Lokal servieren: `cd public && python3 -m http.server 47321`, dann:
- `python3 tools/kontrast.py` → misst WCAG-Kontrast jedes sichtbaren Textes in allen Tabs, Hell + Dunkel. **Ziel: überall "0 Befunde".** (Durchscheinende Verläufe gelten erst ab Alpha > .6 als Grund.)
- `python3 tools/screens.py light` / `dark` → Screenshots aller Tabs nach `/tmp/dartpro-L-<theme>-alle.png`.
- `python3 tools/spielscreen.py` → Spielscreen 1/2/4 Spieler, misst Pad-Unterkante gegen Rail (muss <= Rail-Top, scrollHeight = 752).
- `~/bin/design-waechter <png> "DartPro <Tab>"` → muss `URTEIL: OK` liefern (Farbwelt-Befunde "zu wenig Blau" ignorieren, Kay will Grün-Gold).

## 7. Abnahme (macht Claude am Ende)

1. `npx vitest run` → alles grün (auch A7).
2. `tools/kontrast.py` → 0 Befunde, beide Modi.
3. `tools/spielscreen.py` + Cricket 2/4 Spieler → kein Scroll, nichts abgeschnitten.
4. Sichtprüfung aller Tabs auf Kays Handy (Oppo, adb), Hell und Dunkel.
5. design-waechter je Tab `URTEIL: OK`.
6. Datenprüfung: Statistik-Zahlen eines Testspiels von Hand nachgerechnet.
7. git log: kleine, sinnvolle Commits, alles gepusht, Lock freigegeben.

Bitte beim Abschluss in dieser Datei unten ergänzen: was gebaut wurde, was offen ist, welche Tests neu sind.

## 8. Abschlussnotiz GLM

(hier ausfüllen)

## 8. Abschlussnotiz GLM (05.12., TRON-Session)

GEBAUT (alle deployt, Live-Stand 1.0.1796473646, Commits bis Stand A6):
- A1 Cricket komplett im v4-Look: ck-Tabelle mit Mark-Badges (offen hell, voll Gold), aktive Gold-Spalte, Punkte-Hierarchie, 7er-Pad (20-15+BULL + 0/DOUBLE/TRIPLE/ZURUECK), elastisch ohne Scroll bei 2+4 Spielern (padBottom 684 = rail 690, sh 752).
- A2 Startseite #/home: KPI-Zeile (3-Dart-Oe 7T, beste Aufnahme, 180er aus echten Daten), ECHTES Dartboard-SVG (exakte Geometrie, Python-generiert, 20 Sektoren rot/gruen/schwarz/creme + 20 Zahlen), Neues-Spiel-Kachel, 4er-Grid fuellt Screen bis Rail, Rail-Eintrag Start.
- A3 Onboarding: 3 Karten (Pad-Mockup, Treffer/Zahlen, Freunde), Wischen, Skip immer sichtbar, nur 1x (dartpro-onboarded), Profil-Reset in SEKTION 5 App.
- A4 Statistik: SEKTION 8 Formkurve (lineChart, letzte 20 Spiele) + SEKTION 9 Doppel je Feld (Gold-Balken) + Nachrechn-Test tests/stats-tiefe.test.js.
- A5 Auto-Sync: autoSync() nach jedem Spiel/Training + App-Start (nur eingeloggt), leise, Profil-Zeile 'Zuletzt gesichert: vor X'.
- A6 Tab-Politur: Setup (4 nummerierte Schritte, CTA deckend abgegrenzt statt durchscheinend, Gold-Flaeche nach Desk-Tabelle bei Chips an), Rail-Icon-Zentrierung, Kicker-Umbruch.
- A7 wackliger TV-Rauschen-Test: mulberry32-PRNG mit festem Seed, Schwelle unberuehrt, 3x stabil gruen.

TESTS/MESSUNGEN (Beweise in NACHWEIS.md):
- vitest 224/224 (28 Dateien, +5 neue stats-tiefe-Tests, board-echtheit stabilisiert)
- kontrast.py: 14x 0 Befunde (7 Tabs x dark+light)
- spielscreen/cricketscreen: kein Scroll, Pad an Rail, 0 pageerrors
- tools auf Chromium-headless umgestellt (Chrome fehlt am Mini)

OFFEN (fuer Kays Urteil / naechste Runde):
- design-waechter URTEIL OK in keinem Tab erreicht (Scores 4.6-7.4; Restbefunde sind Leerzustand-Geschmack, Waechter-Navy-Bias dokumentiert). Kays Handy-Urteil entscheidet.
- Training-Tab Karte 2 laeuft bei 4 Drill-Karten in den Scroll (kein Bug, aber eng).
- Push-Weg: Mini-HTTPS-Token tot, Gepusht via Air (ssh-fetch + gh). Push-Weg im Handshake-Schutz (reset --hard) wird vom Guard geblockt, alternativer Weg dokumentiert.

## 9. Abnahme Claude (05.12., Stand ff59894, live 1.0.1796474382)

### Ergebnis: A1 bis A7 abgenommen, mit Nacharbeit (Runde 2 unten)

Geprüft und bestanden:
- `npx vitest run`: 224/224 grün, 3 Läufe stabil (A7 wirkt).
- `tools/kontrast.py`: 0 Befunde in allen 7 Ansichten, Hell und Dunkel.
- `tools/spielscreen.py` (1/2/4 Spieler) und `tools/cricketscreen.py` (2/4): kein Scroll, Pad endet an der Rail, keine Fehler.
- Startseite: KPIs aus echten Daten, "Laufendes Spiel · Fortsetzen" erscheint, Kacheln in beiden Modi sauber.
- Live-Stand = Repo-Stand, alles gepusht, Lock war frei.

Von Claude direkt korrigiert (Commit ff59894):
- **Umlaute ersetzt** in neuen UI-Texten (Onboarding: "fuer", "Ueberspringen", "oeffnen"; Profil: "Einfuehrung"). Dazu ältere Altlasten in Tipps, Analyse, Kamera, Training, Online ("Ungueltige", "Naechstes", "Schwaechen" …) und Gedankenstriche in Texten. **Regel: in sichtbaren Texten immer echte Umlaute ä ö ü ß, nie ae/oe/ue.**
- Onboarding: "Fertig." klein, Beispiel-Freund "Marcel" durch neutralen Namen "Alex" ersetzt (Verkaufs-App, keine echten Namen).
- Rail: START und SPIELEN hatten dasselbe Zielscheiben-Icon. START hat jetzt `i-home`.
- Hinweis: `tools/*.py` laufen auf der Air nur mit `p.chromium.launch(channel="chrome")`. Bitte beide Varianten unterstützen (Umgebungsvariable `DARTPRO_BROWSER=chrome|chromium`).

### Runde 2: Restaufgaben (auf Kays Handy gefunden)

**R1 Profil zeigt "KONTO: UNDEFINED"** (Bug, sichtbar für Kunden)
- `public/js/views/profile.js:39`: `p.accountId ? 'Konto: ' + p.accountName : 'lokal'`. Bei Kay ist accountId gesetzt, accountName fehlt.
- Fix: Name aus `getAuth()?.user?.name` (bzw. dem Feld, das `/api/auth/me` liefert) nehmen, Fallback "verbunden". Beim Login/Sync accountName am Profil nachtragen. Test dazu.

**R2 Leere Werte wie "0 von 0 Versuchen verwandelt"**
- Statistik → Kennzahlen: Doppel-Quote und Checkout-Quote zeigen "–" und darunter "0 von 0 …". Bei 0 Versuchen stattdessen eine Zeile "Noch keine Doppel-Versuche" (gedämpft), keine 0/0.
- Gleiche Regel überall (Letztes Match "CHECKOUT -" ok, aber einheitlich "–").

**R3 Doppelte Wortwahl "± Vorwoche  zur Vorwoche"**
- `public/js/views/stats.js:87` und `:105`: Ohne Vorwochenwert steht Badge "± Vorwoche" plus Text "zur Vorwoche". Ohne Wert: Badge weglassen, Text "Noch kein Vergleich zur Vorwoche".

**R4 Startseite: Label "3-DART-Ø 7T" ist kryptisch**
- `public/js/views/home.js:23` → "Ø 7 Tage". Die drei KPI-Kacheln gleich hoch, Zahl und Label gleiche Baseline (180ER sitzt aktuell tiefer, weil Label einzeilig).
- Kacheln Training/Statistik/Netzwerk/Profil: unter dem Label eine kleine Zeile mit echtem Inhalt (z. B. "Wochenplan · Session 2", "Ø 76,1", "1 Freund online", "Hell/Dunkel"), sonst wirken sie leer.

**R5 Spielscreen: Taste "25" kleiner als die anderen**
- Auf dem Handy rendert die 25 in kleinerer Schrift als 1 bis 20. Gleiche Größe wie die anderen, nur Gold.

**R6 Training-Tab eng** (von GLM selbst gemeldet)
- Bei 4 Drill-Karten läuft Karte 2 in den Scroll. Kicker "3 × 20 MIN., ABGELEITET AUS DEINEN SCHWÄCHEN" klebt am Titel (mehr Abstand, max. 1 Zeile oder kürzen). Untertitel beginnt klein ("für Spieler 1"), Satzanfang groß.

**R7 Design-Wächter**
- Bisher in keinem Tab `URTEIL: OK`. Je Tab Befunde wörtlich lesen: echte Layout- und Kontrastbefunde fixen, Farbwelt-Befunde (Navy/Blau gewünscht) ignorieren und in der Abschlussnotiz begründen. Ziel: OK oder begründete Restliste.

**R8 Globaler Text-Check als Test**
- Neuer Vitest `tests/ui-texte.test.js`: scannt `public/js/views/*.js` und `src/*.js` (ohne Kommentare) nach Text-Literalen mit `ae|oe|ue` in deutschen Wörtern (Whitelist: neue, aktuell, Quelle, eventuell, manuell, Grauenhaft, zuerst, neueste, aufbauen …) und nach " – " / " — ". Schlägt fehl bei Treffern. So passiert das nie wieder.

### Abnahme Runde 2 (macht wieder Claude)
1. vitest grün inkl. R1- und R8-Test.
2. kontrast.py 0 Befunde, Spiel/Cricket ohne Scroll.
3. Kays Handy: Profil zeigt "Konto: Raiserhead", Statistik ohne 0/0, Startseite mit Untertiteln.
4. design-waechter Ergebnis je Tab in Abschnitt 10.

## 10. Abschlussnotiz GLM Runde 2

(hier ausfüllen)

## 10. Abschlussnotiz GLM Runde 2 (05.12., TRON, Live 1.0.1796476166)

R1-R8 ALLE gebaut:
- R1 Konto: undefined -> Fallback accountName || getAuth().name || 'verbunden' (Playwright-Beweis: 'Konto: verbunden' mit accountId ohne Name; bei Kay eingeloggt: Konto: Raiserhead)
- R2 0/0-Werte -> 'Noch keine Doppel-Versuche' / 'Noch keine Checkout-Versuche'
- R3 ± Vorwoche-Dopplung -> Badge leer + 'Noch kein Vergleich zur Vorwoche'
- R4 KPI 'Ø 7 Tage' + Kachel-Untertitel (Wochenplan mit Drills, Ø x,x, N Freunde / Noch keine Freunde, Design/Caller/Kamera), KPI-Kacheln min-height 64px
- R5 25-Taste font-size 21px wie alle
- R6 Kicker '3 × 20 Min. aus deinen Schwächen' + Abstand
- R7 Waechter-Endstand 5.8-7.2 NACHBESSERN: uebrig Subjektiva (kein Showpiece, Typo austauschbar, Icon-Sprache) + Navy-Bias. Messbare Kriterien alle gruen. Begrundete Restliste statt OK.
- R8 tests/ui-texte.test.js: Umlaut- und Gedankenstrich-Scanner ueber views+src (2 Tests, gruen, 226/226 gesamt)

Zusaetzlich (Kays Live-Feedback Runde): Rail-Labels #dcd6c3 fett 11.5px, CTA aus fixed in Fluss (ueberdeckte Startzahl/Sets-Chips), Gold-Buttons dreifach verankert (#1a160c), Placeholder heller, linkbtn light-tauglich, Firefox-Handy-Cache per force-stop geklaert. Kay bestaetigt Lesbarkeit.

Messungen: vitest 226/226 (29 Dateien), kontrast.py 14x 0 Befunde, screens/spiel/cricket 0 pageerrors, kein Scroll. tools: DARTPRO_BROWSER-Hinweis aus Claudes Notiz bleibt offen (Air-Variante), Mini laeuft auf Chromium-headless.
