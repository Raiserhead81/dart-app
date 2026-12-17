import { describe, it, expect } from 'vitest';
import { computeHitStats, throwsOf } from '../src/hitstats.js';
import { buildX01GameRecord } from '../src/result.js';
import { simMatch } from './helpers/sim-match.js';

const T = (k, n, r) => ({ k, n, c: k + n, ...(r != null ? { r } : {}) });

describe('KAY 17.12.: Trefferquote pro Zahl (nur Fakten)', () => {
  it('Anteile, je 3 Darts, Triple-Anteil', () => {
    const h = computeHitStats([T('triple', 20), T('single', 20), T('single', 1), T('miss', 0), T('single', 5), T('single', 20)]);
    expect(h.darts).toBe(6);
    const z = h.rows.find(r => r.n === 20);
    expect(z.total).toBe(3); expect(z.t).toBe(1); expect(z.pct).toBe(50); expect(z.per3).toBe(1.5); expect(z.triplePct).toBeCloseTo(33.3, 1);
    expect(h.zone20.sum).toBe(5); expect(h.zone20.parts.find(p => p.n === 20).pct).toBe(60);
    expect(h.missPct).toBeCloseTo(16.7, 1);
  });
  it('Doppel-Quote nur mit bekanntem Ziel', () => {
    const h = computeHitStats([T('single', 20, 40), T('double', 10, 40), T('double', 20, 40), T('bull', 25, 50), T('single', 20)]);
    const d20 = h.doubles.find(d => d.target === 'D20');
    expect(d20).toEqual(expect.objectContaining({ att: 3, hit: 1 }));
    expect(h.doubles.find(d => d.target === 'Bull').hit).toBe(1);
    expect(h.doublesTotal).toEqual({ att: 4, hit: 2, pct: 50 });
  });
  it('Summen-Eingaben zaehlen nicht, Record liefert r', () => {
    expect(computeHitStats([{ k: 'sum', v: 60 }]).darts).toBe(0);
    const rec = buildX01GameRecord(simMatch({ seed: 2 }), { id: 'x' });
    const th = throwsOf([rec], 'Raiserhead');
    expect(th.length).toBeGreaterThan(20);
    expect(th.some(t => t.r != null)).toBe(true);
  });
});
