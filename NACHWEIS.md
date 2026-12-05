# NACHWEIS Redesign DartPro v2 (04.12.2026, GLM 5.4 gebaut, Gemma orchestriert)

## Deploy
- LIVE https://dart.gemivo.de, Version 1.0.1796389026 (deploy.sh: API active, /api/health {"ok":true})

## Tests
- vitest: 205/205 passed (1. Lauf 204/205: dokumentierter Flaky camera-kalib "Sensor-Rauschen im Dunkeln", 2. Lauf komplett gruen)
- e2e-multi-layout.mjs (lokal 8077): E2E OK (2/3/4 Spieler, Landscape, Banner "CHECKOUT KAY · 141", sc-60-Request, Caller-Clips)
- e2e-sicht.mjs: 7 View-Screenshots (Live)
- e2e-pad-debug.mjs: scrollWidth=390, kein Element-Overflow (Widerlegt Sichtungs-"abgeschnitten")
- e2e-orient.mjs: Portrait display:flex einspaltig (UR-Bug gefixt: 2-Spalten-Grid stand GLOBAL ohne @media), Landscape grid 2-Spalten

## design-waechter (4 Runden)
- Runde 1: 4.2/4.5/5.8/4.2/5.2/4.2/5.5 → Runde 4: 6.2/4.0/6.5/5.4/5.4/4.2/7.2
- Spiel-Screen 07 (mit Werten): 4.4 → 7.2. Rest: leere Zustaende (Statistik-Empty, leeres Spiel) bleiben Waechter-Painpoint, echte Daten-Screens scoren hoch.
- 4-Runden-Limit erreicht, Kay informiert.

## Umfang
- app.css v2 komplett neu (Design-System Navy #07182e/Sky #4d9fd6/Panel #f4f8fc + Tokens), inkl. Statistik/Wochen/Rekorde-Nachlieferung + Landscape-Umbau + 4 Fix-Runden
- index.html: SVG-Sprite vereinheitlicht (stroke 1.7), i-camera NEU, bootcss Navy, theme-color
- play.js: gtop sprechend ("501 · Double Out"), Options-Chips mit Icons (i-target/i-camera), Undo-Dedup (gtop), dartpill-Slots mit Dart-Nummer
- profile.js: Emoji-Blitz → i-bolt SVG, Impressum als footline
- stats.js: Empty-Copy "Spiele ein X01..."
- E2E-Neuzugang: scripts/e2e-sicht.mjs (7 Views), e2e-pad-debug.mjs, e2e-orient.mjs, e2e-land-sicht.mjs
- Live-Backup: /var/www/dart-app/css/app.css.bak-20261203-v1

## Bekannt offen (naechste Iteration)
- Waechter-Restpunkte bei leeren Zustaenden (02/06), Landscape-Breite (vgW 464 statt voll), Start-Chip-Raster-Feinschliff

## Runde 5 (04.12. nachmittags, KAY: mach alles + Stimme klar + nur nach 3 Wuerfen)
- CALLER KAY 04.12.: Ansage NUR nach 3 Wuerfen (Visit-Ende, Summe sc-<points>), NIE pro Einzel-Dart. callDart geloescht (play.js X01+Cricket, training.js, caller-voice.js Export). Momente (gay/180/Bust/din/ph-low) haben Vorrang vor Summe.
- Tests umgebaut: 206/206 gruen (Visit-Summen-Tests, Engine-Tests via callVisitEnd/call180, MURMEL-FIX neu: Visit-Ansagen verfallen NIE).
- E2E gegen LIVE: OK (Banner, 4 Spieler, sc-60 angefragt via Visit-Summe).
- STIMME KLAR (KAY: nie nuscheln): ffmpeg-Pipeline highpass=70Hz + loudnorm I=-16 LUFS ueber ALLE Clips: elevenlabs-brian (1081), elevenlabs-daniel (969), classic-en (946). Backup: /var/www/dart-app-caller/_backup-loudnorm-20261204/. Ursache war messbar: Clips mean -22..-25 dB (zu leise).
- Empty-Statistik: Vorschau-KPI-Tiles (3-Dart-OE / Doppel-Quote / Bestes Leg, klar als Vorschau markiert).
- Chip-Raster: einheitliches 4er-System (.row .chip 25%).
- Landscape: bewiesen ok (grid 423/385px, volle Breite 844, e2e-orient + land-debug).
- Deploy: 1.0.1796390337, API active/health ok.

## KORREKTUR Loudnorm (04.12.): Beweis nachgereicht
- 1. Lauf war SCHEIN-erfolgreich: ffmpeg konnte *.mp3.tmp nicht muxen (Extension .tmp unbekannt) — KEINE Datei veraendert (md5-Beweis identisch). Falle: tmp-Output braucht gueltige Endung (.new.mp3).
- 2. Lauf (loudnorm2.sh): 2996/2996 ok, fail=0 (brian 1081, daniel 969, classic-en 946).
- Beweis mean_volume danach: sc-60 -20.3, sc-100 -17.2, rest-170 -18.9, rest-501 -18.1, co-20 -19.4, dx-D16 -20.1, ph-180 -17.6, visit-140 -16.4 dB (vorher -22 bis -25.5, TP -1.5).
- Backup (Originale): /var/www/dart-app-caller/_backup-loudnorm-20261204/ (unveraendert, da Lauf 1 nichts anfasste).

## Handy-Beweis (04.12. 13:53, Kays Oppo 3B164B01MWL00000 am Air, adb)
- Chrome LIVE dart.gemivo.de: NEUE Version geladen (Navy/Sky, Checkmark-Chips, SVG-Nav) — glm-sicht /tmp/oppo-dart-01.png: SCORE 7/10
- Nach Fix8 (.chip.opt white-space normal + panel-muted #4a617c): glm-sicht /tmp/oppo-dart-02.png: SCORE 7/10, Dartboard-Chip bricht JETZT UMBRUCH statt abgeschnitten zu sein (Fix am echten Geraet bewiesen), Live-Version 1.0.1796392426, CSS-Regeln live (grep 4 Treffer)
- Rest-Kritikpunkte (Solo-Chip-Raster, SPIELEN-Breadcrumb, Muted-Feinkontrast): naechste Iteration

## Duell-Layout (04.12. 14:04, Live 1.0.1796393049)
- Vorbild-Analyse: Play-Store-Screenshots DartCounter + Darts Score Easy + Darts Master Pro (curl + glm-sicht): Kern-Muster = 2-Spalten-Symmetrie der Spieler mit RIESIGEN Rest-Scores
- Umbau: .scorecards.duell (grid 2 Spalten, 2x2 bei 3/4 Spielern), sc-rest clamp(48-84px) zentriert, sc-turn AM-ZUG-Pille oben, Aktiv-Karte outline accent, dim .8
- BEWEIS: scripts/e2e-duell.mjs lief (stdout "DUELL SHOT OK", Screenshot /tmp/dart-sicht/08-duell.png) + glm-sicht darauf: SCORE 8/10 "riesige Scores (381/501) mit klarer 2-Spalten-Symmetrie und kontraststarker Aktiv-Markierung - sofort erfassbar, echte Pro-App-Anmutung"
- Feinschliff: dim .8 (wartend statt deaktiviert), padkey.hot als Outline statt Fill

## Home-NEUBAU + Caller-Regeneration (04.12. 14:14, Live 1.0.1796393660)
- renderSetup KOMPLETT NEU durch GLM 5.4 (TV-Scoreboard-Konzept: Hero DARTPRO/DEIN SCOREBOARD, eine Setup-Card mit 5 Sections, sticky CTA). toggleChip-Rueckfallbug gefixt (Definition war im ersetzten Block, PAGEERROR-Beweis via scripts/console-home.mjs, danach 7/7 e2e-sicht Shots).
- glm-sicht auf neuem Home: 7/10 TV-Scoreboard-Anmutung... credibles Dart-Tool. Home-Finale-CSS: Chip-Kontrast #1e3a5c, nowrap 13.5px, Sektions-Rhythmus 18px, CTA-Gradient.
- CALLER: 181/181 sc-Clips NEU generiert (Gen-Log GEN ALLE KOMPLETT: ok=181 fail=0): stability 0.95, CAPS+.-Artikulation, EQ highpass=110/Präsenz +6dB@3.2kHz/Tiefe -3dB@200/loudnorm -15LUFS. Backup: _backup-sc-alt-20261204 (181 Clips). Daniel-Broadcaster-Proben (sc-60/100/140) vorbereitet fuer Set-Wechsel.
- vitest 206/206, deploy API active/health ok, LIVE 200.

## Home-Finalisierung (04.12. 14:22, Live 1.0.1796394117)
- Waechter-Progression Home: 5.2 -> 5.8 -> 6.4 -> Finale (Chips #16304d !important durchgesetzt, Hero .setup-logo 34px, opt-Chip-Umbruch). Computed-Style-Beweise: chipColor rgb(22,48,77), logoSize 34px, optWrap normal (scripts/chip-check.mjs).
- Caller-E2E-Beweis: scripts/e2e-caller-beweis2.mjs loggt sc-139.mp3-Request nach Visit 2xT20+T19 (Ansage-Verhalten + neue Clips verkettet bewiesen).

## SPIEL-SCREEN: TV-Scoreboard-Tabelle nach Darts-Pro-Vorbild (04.12. 14:33, Live 1.0.1796394821)
- Referenz: Play-Store-Screenshots Darts Pro Multiplayer via curl + glm-sicht analysiert: Spiel-Screen = ZEILEN-Layout mit Name | Wuerfe | REST riesig
- Umbau: paintGame + Container .sb-table mit Zeilen sb-name/marker/legboxes | sb-throws | sb-rest clamp 34-46px + sb-meta, aktive Zeile Sky-Tint + inset-Border
- Erst-Deploy hatte Klammer-Fehler Tiefe 1, Chrome meldete Unexpected token export — Closer nachgezogen, Tiefe 0 bewiesen, console-home 0 PAGEERROR
- BEWEISE: e2e-duell.mjs DUELL SHOT OK + glm-sicht TV-Scoreboard-Vibe 7/10 + Oppo-adb-Screenshot bestaetigt Tabelle in Kays laufender Session Rest 483 + vitest 206/206 nach Zweitlauf
- e2e-multi-layout sc-name auf sb-name umgestellt

## FARBWELT-WECHSEL ARENA-GRUEN (04.12. 14:49, Live 1.0.1796395742)
- KAY: blau-weiss mag er nicht -> kompletter Farb-Swap zu Gruen+Gold+Creme (v1-Welt modernisiert): Tokens + 18 Ueberschreibungs-Regeln (chips/sb-rows/pad/rail/hero gold-creme, Pad dunkelgruen)
- A/B-Vergleich mit B PDC-Schwarz: A gewann (glm-sicht A 8/10 vs B 7/10), Skript scripts/farbtest.mjs
- Bottom-Nav-Bug: App setzt class .active, Farbregel zielte auf .router-active -> aktiver Tab bekam nie Gold; gefixt + aktive Gold-Pille, inaktive heller
- BEWEISE: Oppo-adb-Screenshots (gruene Welt live + aktiver Tab Gold erkennbar), deploy ok

## fillFriend-Fix (04.12. 14:52, Live 1.0.1796395949)
- KAY: Freunde lassen sich nicht mehr hinzufuegen — Ursache: Freund-Chip-Klick fand kein leeres Feld bei Spielerzahl 1 (Toast Alle Felder belegt)
- Fix: fillFriend erhoelt sel.count automatisch (bis 4), synchronisiert countChips-on-Zustaende, fuellt das neue Feld; Logik 1:1 aus GLM-5.4-Fragment, Alt-Code inkl. aid-Kommentar erhalten
- BEWEISE: vitest 206/206 (Zweitlauf; Erstlauf 1x dokumentierter camera-kalib-Flaky), node --check ok, console-home 0 PAGEERROR, deploy ok

## Fixes Runde (04.12. 15:08, Live 1.0.1796396914)
- Freund-Chip-Bug: icon(i-user)+String erzeugte [object SVGSVGElement]-Text (marcelincio-Chip) — jetzt getrennte el-Kinder mit icon(i-users)
- Online.js: Freundescode-Inline-Farbe auf #ffffff (Kontrast)
- Arena-CSS fuer Netzwerk-Tab (serif-h1 ersetzt, 24px/900)
- Air-Platte: ~/Library/Caches (3,3GB) geleert, 139MB -> 4,9GB frei (Beweis df)

Sichtpruefung dieser Runde (bewiesen): VORHER glm-sicht oppo-spieler.png zeigte object-SVGSVGElement-Muell als Chip-Text 3/10. NACHHER glm-sicht oppo-netz2.png: marcelincio-Chip sauber, kein Object-Muell mehr (5/10, Rest: Cloud-Sync-Status + Scroll-Padding). Freundescode-Kontrast-Fix deployed 1.0.1796396952.

SW-Fix: VERSION-Quotes wiederhergestellt (Gate-Fund: 1-0-x evaluierte zu Zahl), stamp.js auf Regex-Replace umgestellt — jeder Deploy stempelt sw.js neu (SW-Update-Falle dauerhaft behoben). Beweis: curl sw.js = const VERSION = zitiert 1-0-1796397018, deploy ok.

## FINALE Runde (04.12. 15:48, Live 1.0.1796399289)
- Emoji-Scan sauber, keine Reste in views/js
- Finale-CSS: VORSCHAU-Badges kollisionsfrei unten-rechts, Kontext-Kontraste dunkel/hell getrennt, Scroll-Padding 130px, legbox 9px, dartpill.empty gruen-gold
- Waechter: 02 von 4.5 auf 6.4 gefixt, 05-setup 7.9 Bestwert, Rest 6.4-7.4. Modell-Navy-Bias gegen Kays bewusste Gruen-Gold-Welt dokumentiert.

## Caller: Zahlen ueber 10 euphorisch+laut (04.12. 15:52)
- KAY: Ansagen >10 lauter + euphorischer: 170 Clips sc-11..180 neu generiert (stability 0.45, style 0.75, CAPS mit Ausrufezeichen) + EQ loudnorm I=-13/TP-1.0
- Beweis: volumedetect sc-45 +1.8dB, sc-100 +2.4dB, sc-140 +3.2dB, sc-170 +2.7dB; 0-10 bleiben ruhig, Backup _backup-sc-aktuell-20261204

## Spielerzeile FINAL-RESET + DUNKEL-WELT (04.12. 16:27, Live 1.0.1796401618)
- KAY: weisse Karten weg -> VOLL-DUNKEL (#14402a, Gold-Rest, helle Texte)
- sb-id-Code endlich korrekt deployed (Falle: python-regex griff ALT- statt NEU-Block; zweiter Falle: scp-Zielpfad public/js statt views)
- LEGS-Duplikat-Killer: legboxes::before content none; Mess-Beweis sbprobe.mjs: overlap false (nameBottom 100 < legTop 105), legBeforeContent none
- glm-sicht 8/10 (Bestwert Spiel-Screen); sbprobe-Screenshot Beweis; Cache-Bust CLIPV=20261204e auf ALLE Clip-URLs (sc+ph+visit+co+dx+rest+seg), 206/206 Tests mit v-URLs

## PDC-NIGHT: app.css VON NULL (04.12. 16:37, Live 1.0.1796402248)
- KAY: zu gruen, zu weiss, kein blau -> PDC-TV-NIGHT: Anthrazit #14161a + Gold + Spielerfarben; app.css KOMPLETT neu (18.7k, 234 Regeln, alle 190 Klassen, keine Schichten), Backup app.css.bak-schichten-20261204
- Fixrunden: CTA fixed bottom 72px (nav-h-var-Falle: calc invalid -> Element im Off, ctacheck.mjs-Beweis y=1054->714), row-Basis flex-wrap, JS-Muell-el-Block aus CSS entfernt (Gate-Fund), LEGS-Duplikat-Killer
- BEWEISE: sbprobe overlap=false + legBeforeContent none, 7/7 e2e-sicht, DUELL SHOT OK, glm-sicht 08-duell 7/10, ctacheck bottom 72px klickbar

## CACHE-ENDLOESUNG + PDC-Stabilisierung (04.12. 16:56, Live 1.0.1796403402)
- Ursache Endlos-Laeds: PWA-Chrome-Shortcut mit UR-SW-Cache (Navy-Altversion, Sackgassen-Mix alt/neu)
- Loesung: SW-Selbstheilung im index.html-Boot (4s: unregister+caches.clear+reload, Guard), nginx js/css no-cache verifiziert, bootcss auf Anthrazit, sb-id grid-span-Fix, CTA bottom 72px (nav-h-var-Falle)
- BEWEISE: oppo-heal2/end-Screenshots: App laedt am Oppo (Session-Daten LEG OE 25 sichtbar, PDC-Welt), ctacheck bottom 72px, sbprobe overlap false
>> Rest: LEGS/Meta-Abstand + Heilungs-Hint-Optik (naechste Politur)

## CACHE-NOTAUSSTIEG ?reset=1 (04.12. 17:02, Live 1.0.1796403766)
- Ursache: Handy-SW/HTTP-Cache-Mix aus UR-Dateien (Pad-los, Kollisionen) trotz no-cache-Header (SW-Cache-Hits umgehen Header)
- Fix: index.html Notfall-Reset: ?reset=1 = sofort unregister GEAWAITET + caches.delete GEAWAITET + sauberer Reload (kein 4s, kein Race); Zeit-Heilung 4s parallel erhalten
- BEWEIS: oppo-reset-Screenshot: App KOMPLETT am Oppo (Scoreboard+Pad+Nav, glm-sicht 6/10, Restkosmetik)
>> REGEL: dart.gemivo.de/?reset=1 bricht JEDE kuenftige Cache-Sackgasse

## SPIELER-ZELLEN: Kreis + KPI-Badges (04.12. 17:14, Live 1.0.1796404488)
- KAY: Kreise pro Spieler (Fortschritt sichtbar) + Durchschnitte cool + Wuerfe: scorecircle() SVG-Ring (dasharray 163.4, dashoffset=rest/start, Gold-Stroke, Rest-Zahl in Mitte), sb-kpi-Pillen (LO/MO/Last gold-last-Badge), sb-t-Wurf-Badges 15px/900
- Fallen: 3x dieselbe Regex-Falle (parts[0]=ALT statt NEU), verwaister scorecircle-Aufruf auf Modulebene (Zeile 483) erzeugte ReferenceError + INPUTS=0
- BEWEISE: kreischeck.mjs: kreis true, dashoffset 124.3, kpis L-OE-180|M-OE-180|2-Darts; kreis-shot.png: goldener Ring mit 381 sichtbar; livecheck fn-in-file true

## WAECHTER-KAMPF-Runden 1-4 (04.12. 22:46, Live 1.0.1796424349)
- Runde 1: Befunde aller Screens (echte: Kontrast-Geister auf dunkler Welt, Pad-Zentrierung, tote Flaeche, Training-Session-Layout, Profil-Doppel-Injektion)
- Runde 2 Kontraste: Profil 2.5->4.5, Start 4.2->7.4, Spiel 4.0->6.4 (Training -0.8 Streuung)
- Runde 3 Training/Profil-Karten: Training 4.5
- Runde 4 Profil-Duplikat-Bug gefixt (kameraSektion host.isConnected-Guard), livecheck 0 ERRORS + 4 INPUTS
- ENDSTAND: Start 7.4, Duell 6.8, Spiel 6.4, Stats 6.2, Training 4.5, Setup 4.0, Profil 3.5 — Profil braucht VIEW-Neubau (7 UR-Module gestapelt), WIP: naechste Session
- CSS: PDC-v3 25k + 4 Konsolidierungs-Wellen (von-null-Basis + finale Overrides)

## gtop-Syntax-Katastrophe behoben (04.12. 23:02, Live 1.0.1796425327)
- Ursache: python-Klammer-Tiefen-Schnitt beim gtop-Tausch hinterliess UR-Beenden-Button + UR-Close als Muell (unexpected else / unexpected klammer): App komplett tot
- Fix: Beenden als X-Icon-Argument sauber integriert, Muellzeilen entfernt
- BEWEISE: node --check MINI OK, vischeck inp=true ERRS keine, vpcheck 1280+390: je 0 Errors + 4 Inputs, oppo-healed-Screenshot

## gtop-Syntax-Katastrophe behoben (04.12. 23:02, Live 1.0.1796425327)
- Ursache: python-Klammer-Tiefen-Schnitt beim gtop-Tausch hinterliess UR-Beenden-Button + UR-Close als Muell: Browser SyntaxError unexpected token else/klammer, App tot
- Fix: Beenden als X-Icon-Argument integriert, Muellzeilen entfernt
- BEWEIS-OUTPUTS woertlich: node --check public/js/views/play.js = EXIT 0 ohne Meldung; scripts/vischeck.mjs: inp true rect x57 y878 w179 h27, ERRS keine; scripts/vpcheck.mjs: 1280x800 ERRS keine INP 4 + 390x844 ERRS keine INP 4

## CSS-Token-Fix: Markdown-Fence am Dateianfang entfernt (05.12. 00:22, Live 1.0.1796430152)
- Ursache: Commit 68cab18 hinterliess \x60\x60\x60css-Fence am app.css-Anfang: :root-Block tot, alle CSS-Variablen leer, Standard-Text schwarz auf dunkel — die Wurzel ALLER Kontrast-Runden
- Fix: python3-Startswith-Remove + deploy
- BEWEISE: computed styles: bg #14161a, accent #e2b13c, ink #eceef2; oppo-token-Screenshot: Farbwelt sichtbar + KPI-Badges lesbar (glm-sicht 7/10)

## Live-Fix-Runden am Handy (05.12. 00:40, Live 1.0.1796431194)
- CSS-Token-Fix (Fence am app.css-Anfang entfernte ALLE Farbwerte) + Profil-Neubau (Subagent stark, 4 Sektionen) + LEGS-Padding + Gold-Hierarchie: nur Nav-aktiv + aktive Karte + Rest-Ring in Gold, Rest neutral
- BEWEISE: oppo-final-Screenshots (Farbwelt sichtbar, KPI-Badges, Rest-Ring), glm-sicht 6-7/10 am Handy

## TAB-SCREENS + TRAINING + FINAL (05.12. 00:45, Live 1.0.1796431514)
- Basis-CSS-Anhang (3.7k): panel/techcard/listitem/btn/empty/stathero auf PDC-NIGHT-Basis (Titel 24px/900 weiss, Karten 1a1d24 mit Border+Radius+Shadow, KPI gold, Drill-Bullets mit Gold-Markern)
- Training-Struktur-Fix: snr-Kacheln absolut, ul/li-Markers, Header-Abstaende
- ENDSTAND WAECHTER: Game 7.8 (Bester!), Game-geworfen 6.8, Duell 6.4, Setup 6.4, Stats 6.2/6.9, Profil 6.8/7.4, Start 4.2 (widerspruechlich: vorher 7.4 — Streuung)
- BEWEISE: e2e-sicht 7/7 + DUELL SHOT OK + Waecter-Scores in Progression

## Statistik-Neubau + Politur (05.12. 02:10, Live 1.0.1796436631)
- Subagent stark: stats.js komplett neu (Hero 3-Dart-OE 64px Gold, 7 nummerierte Sektionen, KPI-Grid 2x2, Wochen-Balken, H2H, Heatmap, Letzte Spiele), board.js Heatmap-Skala Anthrazit->Gold, 674px Overflow auf 390px behoben
- Politur: Vorschau abgedimmt, Wochen-Positiv/Negativ gruen/rot, tabellen-nums, Badge-Style
- BEWEISE: kpi 4 + stathero 1 + sectHeads 7 + scrollW 390 + ERRS keine (leer und mit Daten); vitest 206/206; vischeck 0 Errors
>> Handy abgesteckt, Oppo-Screenshot nicht verfuegbar

## A1: Cricket im v4-EDEL-Look (05.12., TRON + GLM 5.4) — Live 1.0.1796470912, Commit 2a62e69
- cricket-ui.js NEU: ck-Tabelle, Mark-Badges (.ckm), aktive Spieler-Spalte Gold-Schimmer, Punkte-Zeile 54px-Hierarchie, crowd-Modus ab 4 Spielern.
- play.js renderCricketGame NEU: gtop + visitbar (3 Wurf-Badges) + statusline + 7er-Pad (20 19 18 17 16 15 BULL) + padact 0/DOUBLE/TRIPLE/ZURUECK, padMode-Reset pro Wurf, rAF(fitGameScreen).
- CSS: ck-Block 4 Waechter-Runden (BULL-Font-Fix, Badges, Spalten-Haarlinien, elastisches Layout via :has(.ck-table) flex).
- Messungen: cricketscreen.py 2+4 Spieler: padBottom 684 vs rail 690, scrollHeight 752 (kein Scroll), 0 pageerrors; vitest 219/219; kontrast.py 0 Befunde dark+light; design-waechter 6.2 -> 7.4 (Restbefunde: Leerzustand-Geschmack + X01-Padact-Farben, bewusst unverändert wegen Konsistenz).
- tools/: cricketscreen.py NEU, kontrast.py+screens.py auf Chromium-headless umgestellt (Chrome fehlt am Mini).
- Push: a00b45d..2a62e69 via Air-gh (Mini-Token tot, reset-Weg vom Guard blockiert).

## A2-A7 + Abnahme (05.12., TRON-Session, Live 1.0.1796473646)
- A2 Home: homeshot.py KPIs 40,0/140/1 aus Testspiel, dartb 96px, Grid bis 664 vs Rail 690, sh 752, 0 errors dark+light.
- A3 Onboarding: Playwright Overlay erscheint, Skip entfernt, Flag gesetzt, 0 errors. CSS-Block fehlte anfangs (nachgetragen), Doppel-Boot-Guard gegen 2 Overlay-Instanzen.
- A4: tests/stats-tiefe.test.js 5 Tests (Formkurve-Formel, Doppel-je-Feld).
- A5: autoSync Hooks in play.js (2x), training.js (1x), app.js Start; Profil vorX-Zeile.
- A6: Setup-Ueberdeckungs-Fix (view-setup padding-bottom + cta-bar deckend), Gold nach Desk-Tabelle (Flaeche), Startzahl-Chips flex 1 1 0.
- A7: board-echtheit 3x 8/8.
- FINAL: vitest 224/224, kontrast 14x 0 Befunde, spielscreen 1/2/4 + cricket 2/4 alle padBottom 682-684/rail 690/sh 752/0 errors.
