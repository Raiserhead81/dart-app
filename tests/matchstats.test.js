import { describe, it, expect } from 'vitest';
import { computeMatchStats, bestIndex, sameEvening, eveningStats } from '../src/matchstats.js';
import { buildX01GameRecord } from '../src/result.js';
import { simMatch } from './helpers/sim-match.js';

describe('KAY 17.12.: Match-Statistik nach Profi-Standard', () => {
  const st = simMatch();
  const ms = computeMatchStats(st);
  it('Match ist fertig, Legs stimmen mit legEvents', () => {
    expect(st.finished).toBe(true);
    expect(ms.legs.length).toBe(st.legEvents.length);
    const won = ms.players.reduce((a, p) => a + p.legsWon, 0);
    expect(won).toBe(st.legEvents.length);
  });
  it('Average = Punkte/Darts*3, Gewinner hat 501 je gewonnenem Leg erzielt', () => {
    for (const p of ms.players) expect(p.avg3).toBeCloseTo(p.points / p.darts * 3, 1);
    const w = ms.players[st.winner];
    expect(w.points).toBeGreaterThanOrEqual(501 * w.legsWon);
  });
  it('Checkout = Treffer / Darts aufs Doppel, Treffer = gewonnene Legs', () => {
    for (const p of ms.players) { expect(p.coHits).toBe(p.legsWon); expect(p.coAtt).toBeGreaterThanOrEqual(p.coHits); }
  });
  it('KAY 17.12.: Doppel-Quote je Dart + Checkout je Aufnahme getrennt', () => {
    for (const p of ms.players) {
      expect(p.cvHits).toBe(p.legsWon);
      expect(p.cvAtt).toBeGreaterThanOrEqual(p.cvHits);
      expect(p.cvAtt).toBeLessThanOrEqual(p.coAtt);
      if (p.cvAtt) expect(p.cvPct).toBeCloseTo(p.cvHits / p.cvAtt * 100, 1);
      if (p.coAtt) expect(p.coPct).toBeCloseTo(p.coHits / p.coAtt * 100, 1);
    }
  });
  it('Holds + Breaks = gewonnene Legs; Saetze nummeriert', () => {
    for (const p of ms.players) expect(p.holds + p.breaks).toBe(p.legsWon);
    expect(ms.legs.every(l => l.set >= 1)).toBe(true);
  });
  it('Satz-Filter liefert nur Legs dieses Satzes', () => {
    const s1 = computeMatchStats(st, { legFilter: e => e.set === 1 });
    expect(s1.legs.every(l => l.set === 1)).toBe(true);
    expect(s1.players[0].darts).toBeLessThan(ms.players[0].darts);
  });
  it('bestIndex: hoeher besser, niedriger besser, Gleichstand = -1', () => {
    expect(bestIndex([50, 60])).toBe(1);
    expect(bestIndex([15, 12], true)).toBe(1);
    expect(bestIndex([3, 3])).toBe(-1);
    expect(bestIndex([null, 2])).toBe(1);
  });
  it('Abend: gewichtet ueber Darts, nicht Mittel der Averages', () => {
    const a = buildX01GameRecord(simMatch({ seed: 3 }), { id: 'a', date: '2026-12-17T19:00:00Z' });
    const b = buildX01GameRecord(simMatch({ seed: 9, firstTo: 1, setsTo: 0 }), { id: 'b', date: '2026-12-17T20:30:00Z' });
    const c = buildX01GameRecord(simMatch({ seed: 5 }), { id: 'c', date: '2026-12-16T20:30:00Z' });
    const ev = sameEvening([a, b, c], b);
    expect(ev.map(g => g.id)).toEqual(['a', 'b']);
    const es = eveningStats(ev, ['Raiserhead', 'marcelincio']);
    const r = es[0];
    expect(r.matches).toBe(2);
    expect(r.avg3).toBeCloseTo(r.points / r.darts * 3, 1);
    expect(a.results[0].hiCO).toBeGreaterThan(0);
    // Doppel-Quote = Darts, Checkout = Aufnahmen, je Abend aufsummiert
    const sum = (k) => ev.reduce((x, g) => x + g.results[0][k], 0);
    expect(r.coAtt).toBe(ev.reduce((x, g) => x + g.results[0].doubles.attempts, 0));
    expect(r.cvAtt).toBe(ev.reduce((x, g) => x + g.results[0].checkouts.attempts, 0));
    expect(r.coAtt).toBe(sum('coDarts'));
    expect(r.cvPct).not.toBeNull();
  });
});
