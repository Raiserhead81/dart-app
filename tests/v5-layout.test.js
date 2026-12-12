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
});
