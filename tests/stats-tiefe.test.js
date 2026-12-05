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
