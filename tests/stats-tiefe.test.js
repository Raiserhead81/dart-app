import { describe, it, expect } from 'vitest';

// Identische Logik wie public/js/views/stats.js (Sektion 8 Formkurve / 9 Doppel je Feld)

const formkurve = (games, player) => games
  .filter(g => g.kind === 'x01')
  .map(g => (g.results || []).find(r => r.player === player))
  .filter(r => r && r.darts > 0)
  .map(r => Math.round(r.points / r.darts * 300) / 100);

const doppelfelder = (games, player) => {
  const counts = {};
  for (const g of games) {
    for (const t of (g.boardThrows || [])) {
      if (t.k === 'double' && t.p === player) counts[t.n] = (counts[t.n] || 0) + 1;
    }
  }
  return Object.entries(counts).sort((a, b) => b[1] - a[1]);
};

describe('Stats-Tiefe: Formkurve', () => {
  it('400 Punkte in 30 Darts -> 40', () => {
    const games = [{ kind: 'x01', results: [{ player: 'A', darts: 30, points: 400 }] }];
    expect(formkurve(games, 'A')).toEqual([40]);
  });

  it('zwei Spiele -> [40, 39]', () => {
    const games = [
      { kind: 'x01', results: [{ player: 'A', darts: 30, points: 400 }] },
      { kind: 'x01', results: [{ player: 'A', darts: 40, points: 520 }] }
    ];
    expect(formkurve(games, 'A')).toEqual([40, 39]);
  });

  it('darts === 0 -> kein Eintrag (null)', () => {
    const games = [{ kind: 'x01', results: [{ player: 'A', darts: 0, points: 0 }] }];
    expect(formkurve(games, 'A')).toEqual([]);
  });
});

describe('Stats-Tiefe: Doppel je Feld', () => {
  const games = [{
    boardThrows: [
      { p: 'A', k: 'double', n: 20 },
      { p: 'A', k: 'double', n: 20 },
      { p: 'A', k: 'double', n: 16 },
      { p: 'A', k: 'triple', n: 20 },
      { p: 'B', k: 'double', n: 8 }
    ]
  }];

  it('nur k === double und p === A zaehlen, absteigend sortiert', () => {
    const erg = doppelfelder(games, 'A');
    expect(erg).toEqual([['20', 2], ['16', 1]]);
    expect(Object.fromEntries(erg)).toEqual({ '20': 2, '16': 1 });
  });

  it('Spieler B bekommt nur sein Doppel 8', () => {
    expect(doppelfelder(games, 'B')).toEqual([['8', 1]]);
  });
});

describe('Checkout-Ranges', () => {
  it('Treffer/Versuche je Rest-Bereich', () => {
    const visits = [
      { atDouble: 1, atRests: [40], hit: true },
      { atDouble: 1, atRests: [80], hit: false }
    ];
    const ranges = { '2-40': { h: 0, a: 0 }, '41-80': { h: 0, a: 0 }, '81-120': { h: 0, a: 0 }, '121-170': { h: 0, a: 0 } };
    for (const v of visits) {
      const rests = v.atRests || [];
      for (const r of rests) {
        if (r == null) continue;
        const key = r <= 40 ? '2-40' : r <= 80 ? '41-80' : r <= 120 ? '81-120' : '121-170';
        ranges[key].a++;
      }
      if (v.hit && rests.length) {
        const rLetzt = rests[rests.length - 1];
        if (rLetzt != null) { const key = rLetzt <= 40 ? '2-40' : rLetzt <= 80 ? '41-80' : rLetzt <= 120 ? '81-120' : '121-170'; ranges[key].h++; }
      }
    }
    expect(ranges['2-40']).toEqual({ h: 1, a: 1 });
    expect(ranges['41-80']).toEqual({ h: 0, a: 1 });
    expect(ranges['81-120']).toEqual({ h: 0, a: 0 });
    expect(ranges['121-170']).toEqual({ h: 0, a: 0 });
  });
});
