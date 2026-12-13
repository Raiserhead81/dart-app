// KAY 12.12. (10/10): Regressionen aus der Layout-Runde festnageln.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { buildWeeklyPlan } from '../src/benchmarks.js';

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

describe('v5 Layout-Runde', () => {
  it('Wochenplan hat Session-Nummern 1..3 (kein "SESSION undefined")', () => {
    const plan = buildWeeklyPlan({ weaknesses: [] });
    expect(plan.map(s => s.day)).toEqual([1, 2, 3]);
    const view = read('public/js/views/training.js');
    expect(view).not.toMatch(/s\.nr\b/);
    expect(view).toMatch(/s\.day/);
  });
  it('v5.css ist eingebunden und im Service Worker vorgeladen', () => {
    expect(read('public/index.html')).toMatch(/href="\/css\/v5\.css"/);
    expect(read('public/sw.js')).toMatch(/'\/css\/v5\.css'/);
  });
  it('Statuszeile im Spiel ist einzeilig mit fester Hoehe (Tasten springen nicht)', () => {
    const css = read('public/css/v5.css');
    expect(css).toMatch(/\.view-game \.statusline \{[^}]*height: 26px[^}]*white-space: nowrap/s);
  });
  it('Breitbild: fitGameScreen zieht eine Seitenleiste nicht von der Hoehe ab', () => {
    expect(read('public/js/app.js')).toMatch(/rail\.offsetWidth > rail\.offsetHeight/);
  });
  it('Spielkopf zeigt Sets, Statuszeile sagt Finish-Zone statt "bis zum Aus"', () => {
    const play = read('public/js/views/play.js');
    expect(play).toMatch(/' · BO' \+ st\.setsTo \+ ' Sets'/);
    expect(play).not.toMatch(/bis zum Aus/);
  });
  it('Spielstart aus #/play/neu wechselt auf die Spielansicht (nicht zurueck ins Setup)', () => {
    expect(read('public/js/views/play.js')).toMatch(/if \(location\.hash !== '#\/play'\) location\.hash = '#\/play'; else rerender\(\);/);
  });
  it('Bull und 25er werden als volle Kreise gezeichnet', () => {
    expect(read('public/js/board.js')).toMatch(/r0 === 0\s*\? mk\('circle'/);
  });
  it('Fokus-Karte in Cricket, Halve-It und Killer, fitGameScreen gibt ihr den freien Platz', () => {
    const play = read('public/js/views/play.js');
    expect((play.match(/gFocus\(\{/g) || []).length).toBeGreaterThanOrEqual(3);
    expect(read('public/js/app.js')).toMatch(/gf\.style\.height = \(frei - 12\)/);
  });
  it('Zurueck-Knopf mit Loeschen-Symbol und Beschriftung, kein ZURÜCK in Grossbuchstaben im Code', () => {
    const play = read('public/js/views/play.js');
    expect(play).not.toMatch(/L\('ZURÜCK'/);
    expect((play.match(/icon\('i-backspace'\)/g) || []).length).toBe(4);
    expect(read('public/index.html')).toMatch(/id="i-backspace"/);
  });
  it('Spielende: Neues Spiel ist Hauptaktion, Kennzahlen als Raster', () => {
    const play = read('public/js/views/play.js');
    expect(play).toMatch(/class: 'res-actions'[\s\S]{0,120}btn primary wide[\s\S]{0,120}Neues Spiel/);
    expect(play).toMatch(/class: 'res-kpis'/);
  });
  it('Trainingsspiel: kein englisches Undo mehr, Beenden mit Abbrechen verwirft nichts', () => {
    const tr = read('public/js/views/training.js');
    expect(tr).not.toMatch(/icon\('i-undo'\), 'Undo'/);
    expect(tr).toMatch(/else if \(!s\.throws\.length\)/);
  });
  it('Netzwerk: Freunde als Karten, Rangliste als Liste statt Tabelle, kein X-Knopf mit Text', () => {
    const on = read('public/js/views/online.js');
    expect(on).toMatch(/class: 'net-card net-friend'/);
    expect(on).toMatch(/class: 'net-card net-rank'/);
    expect(on).not.toMatch(/rank-table/);
    expect(on).not.toMatch(/}, 'X'\)/);
  });
  it('Im Spiel ist die untere Leiste ausgeblendet, fitGameScreen rechnet ohne sie', () => {
    const app = read('public/js/app.js');
    expect(app).toMatch(/classList\.toggle\('im-spiel', !!g\)/);
    expect(app).toMatch(/railFixed \? rail\.offsetHeight \+ 6 : 12/);
    const css = read('public/css/v5.css');
    expect(css).toMatch(/@media \(max-width: 1023px\) \{[^@]*html\.im-spiel \.rail[^{]*\{ display: none !important; \}/s);
    expect(css).toMatch(/html\.im-spiel \.view\.view-game \{ padding-bottom: /);
  });
  it('Trainingsspiel markiert das Zielfeld, Scheibe nutzt Tasten-Rot und Tasten-Gruen', () => {
    const board = read('public/js/board.js');
    expect(board).toMatch(/highlight = null/);
    expect(board).toMatch(/red: '#c94343', green: '#34a372'/);
    expect(read('public/js/views/training.js')).toMatch(/highlight: trainingTargetCodes\(s\)/);
  });
  it('Breitbild: Inhaltsseiten und Setup teilen eine Spaltenbreite', () => {
    const css = read('public/css/v5.css');
    expect(css).not.toMatch(/\.view\.view-setup \{ max-width: 760px/);
  });
});

