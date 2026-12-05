import { describe, it, expect } from 'vitest';
import { newHalveIt, applyHalveDart, HALVE_TARGETS } from '../src/halveit.js';

const miss = { n: 0, k: 'miss', v: 0 };

describe('Halve-It', () => {
  it('newHalveIt: 2 Spieler, Punkte 0, Runde 0', () => {
    const st = newHalveIt({ players: ['A', 'B'] });
    expect(st.players.length).toBe(2);
    expect(st.points).toEqual([0, 0]);
    expect(st.round).toBe(0);
    expect(st.current).toBe(0);
  });

  it('Treffer T20 in Runde 0 gibt +60 Punkte', () => {
    const st = newHalveIt({ players: ['A', 'B'] });
    applyHalveDart(st, { n: 20, k: 'T', v: 60 });
    expect(st.points[0]).toBe(60);
    expect(st.hits[0]).toBe(1);
  });

  it('3 Misses halbieren Punkte (61 -> 30)', () => {
    const st = newHalveIt({ players: ['A', 'B'] });
    st.points[0] = 61;
    const evs = [0, 1, 2].map(() => applyHalveDart(st, miss));
    expect(st.points[0]).toBe(30);
    expect(evs.some(e => e.halved === true)).toBe(true);
  });

  it('Rundenwechsel nach allen Spielern', () => {
    const st = newHalveIt({ players: ['A', 'B'] });
    for (let i = 0; i < 6; i++) applyHalveDart(st, miss);
    expect(st.round).toBe(1);
    expect(st.current).toBe(0);
  });

  it('Match-Ende nach Runde 7, Spieler 0 gewinnt', () => {
    const st = newHalveIt({ players: ['A', 'B'] });
    let ev;
    for (let r = 0; r < 7; r++) {
      for (let p = 0; p < 2; p++) {
        for (let d = 0; d < 3; d++) {
          ev = p === 0
            ? applyHalveDart(st, { n: HALVE_TARGETS[r], k: 'S', v: HALVE_TARGETS[r] })
            : applyHalveDart(st, miss);
        }
      }
    }
    expect(ev.type).toBe('match');
    expect(st.winner).toBe(0);
    expect(st.points[0]).toBeGreaterThan(0);
  });
});
