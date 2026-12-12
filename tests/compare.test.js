import { describe, it, expect } from 'vitest';
import { computePlayerStats, headToHead, gamesAsAlias } from '../src/stats.js';
import {
  accountAliases,
  canonicalGameId,
  computeMultiStats,
  computeHeadToHead,
  buildComparisonRows
} from '../src/compare.js';

const mkGame = (id, date, results) => ({
  id,
  kind: 'x01',
  date,
  label: '501 Double Out',
  players: results.map(r => r.player),
  results
});

const mkRes = (player, opts = {}) => ({
  player,
  points: opts.points ?? 501,
  darts: opts.darts ?? 30,
  first9: opts.first9 ?? { points: 180, darts: 9 },
  checkouts: opts.checkouts ?? { hits: 1, attempts: 3 },
  doubles: opts.doubles ?? { hits: 1, attempts: 4 },
  counts: opts.counts ?? { c100: 1, c140: 0, c180: 0 },
  legsWon: opts.legsWon ?? (opts.won ? 3 : 1),
  legsPlayed: opts.legsPlayed ?? 4,
  bestVisit: opts.bestVisit ?? 100,
  visits: 10,
  won: !!opts.won
});

describe('compare.js — Direktvergleich & Alias-Auflösung', () => {
  it('accountAliases findet lokales Solo-Profil neben Account-Namen (Kay + Raiserhead), ignoriert Freunde & Generika', () => {
    const games = [
      mkGame('g1', '2026-12-01T10:00:00Z', [mkRes('Kay')]),
      mkGame('g2', '2026-12-02T10:00:00Z', [mkRes('Spieler 1')]),
      mkGame('g3', '2026-12-03T10:00:00Z', [mkRes('marcelincio')]),
      mkGame('g4', '2026-12-04T10:00:00Z', [mkRes('Raiserhead'), mkRes('marcelincio')])
    ];
    expect(accountAliases(games, 'Raiserhead', ['marcelincio'])).toEqual(['Raiserhead', 'Kay']);
  });

  it('canonicalGameId entfernt :userId-Suffix für Deduplizierung über Owner-Pools', () => {
    expect(canonicalGameId({ id: 'gmxhw7e5e7z1k4n:3' })).toBe('gmxhw7e5e7z1k4n');
    expect(canonicalGameId({ id: 'gmxhw7e5e7z1k4n' })).toBe('gmxhw7e5e7z1k4n');
  });

  it('computeMultiStats führt Aliases zusammen, dedupliziert Kopien und berechnet avg7d', () => {
    const now = new Date('2026-12-12T12:00:00Z').getTime();
    const games = [
      mkGame('old1', '2026-11-20T12:00:00Z', [mkRes('Kay', { points: 300, darts: 30, counts: { c100: 1, c140: 1, c180: 0 }, bestVisit: 140 })]),
      mkGame('new1', '2026-12-10T18:00:00Z', [mkRes('Raiserhead', { points: 600, darts: 30, counts: { c100: 2, c140: 0, c180: 1 }, bestVisit: 180, won: true }), mkRes('marcelincio', { points: 450, darts: 30 })]),
      mkGame('new1:3', '2026-12-10T18:00:00Z', [mkRes('Raiserhead', { points: 600, darts: 30, counts: { c100: 2, c140: 0, c180: 1 }, bestVisit: 180, won: true }), mkRes('marcelincio', { points: 450, darts: 30 })])
    ];
    const st = computeMultiStats(games, ['Raiserhead', 'Kay'], { now });
    expect(st.games).toBe(2);
    expect(st.wins).toBe(1);
    expect(st.avg3).toBe(45);
    expect(st.avg7d).toBe(60);
    expect(st.counts.c180).toBe(1);
    expect(st.counts.c140).toBe(1);
    expect(st.counts.c100).toBe(3);
    expect(st.bestVisit).toBe(180);
  });

  it('computeHeadToHead dedupliziert gemeinsame Spiele über beide Pools und liefert Duell-Stats + Legs', () => {
    const gA = mkGame('m1', '2026-12-10T18:30:00Z', [
      mkRes('Raiserhead', { points: 1819, darts: 158, legsWon: 1, legsPlayed: 4, won: false }),
      mkRes('marcelincio', { points: 1984, darts: 159, legsWon: 3, legsPlayed: 4, won: true })
    ]);
    const gB = { ...gA, id: 'm1:3' };
    const g2 = mkGame('m2', '2026-12-11T20:00:00Z', [
      mkRes('Kay', { points: 1503, darts: 90, legsWon: 3, legsPlayed: 5, won: true }),
      mkRes('marcelincio', { points: 1400, darts: 90, legsWon: 2, legsPlayed: 5, won: false })
    ]);
    const h2h = computeHeadToHead([gA, gB, g2], ['Raiserhead', 'Kay'], ['marcelincio']);
    expect(h2h.games).toBe(2);
    expect(h2h.winsA).toBe(1);
    expect(h2h.winsB).toBe(1);
    expect(h2h.legsA).toBe(4);
    expect(h2h.legsB).toBe(5);
    expect(h2h.matches).toHaveLength(2);
    expect(h2h.matches[0].id).toBe('m2');
    expect(h2h.statsA.games).toBe(2);
    expect(h2h.statsB.games).toBe(2);
  });

  it('buildComparisonRows bewertet Darts pro Leg invertiert (weniger ist besser) und zählt Kategorien korrekt', () => {
    const a = { avg3: 55.2, avg7d: 58.0, first9: 64.0, doubles: { pct: 25 }, checkout: { pct: 30 }, bestVisit: 140, dartsPerLeg: 27.5, counts: { c180: 1, c140: 3, c100: 12 }, legsWon: 20, games: 10 };
    const b = { avg3: 48.0, avg7d: 50.0, first9: 60.0, doubles: { pct: 35 }, checkout: { pct: 30 }, bestVisit: 120, dartsPerLeg: 32.0, counts: { c180: 0, c140: 4, c100: 10 }, legsWon: 15, games: 25 };
    const cmp = buildComparisonRows(a, b);
    const dpl = cmp.rows.find(r => r.key === 'dartsPerLeg');
    expect(dpl.better).toBe('a');
    expect(dpl.shareA).toBe(100);
    expect(dpl.shareB).toBeLessThan(100);
    const dbl = cmp.rows.find(r => r.key === 'doubles');
    expect(dbl.better).toBe('b');
    const co = cmp.rows.find(r => r.key === 'checkout');
    expect(co.better).toBe('tie');
    expect(cmp.scoredTotal).toBe(11);
    expect(cmp.scoreA).toBe(8);
    expect(cmp.scoreB).toBe(2);
  });
});


describe('Echte Statistik: keine Testwuerfe / Abbrueche', () => {
  const leg = (n, darts, won) => ({ leg: n, darts, won });
  const duel = (id, date, legsA, legsB, extraA = {}) => ({
    id, kind: 'x01', date, players: ['Kay', 'Marc'],
    results: [
      { player: 'Kay', points: 1800, darts: 150, legsWon: 1, legsPlayed: 4, won: false, legs: legsA, ...extraA },
      { player: 'Marc', points: 2001, darts: 150, legsWon: 3, legsPlayed: 4, won: true, legs: legsB }
    ]
  });

  it('Darts pro Leg zaehlt nur real beendete Legs', () => {
    // Kay: Leg 1 verloren (20 Darts, beendet), Leg 2 gewonnen (15, beendet), Leg 3 abgebrochen (100 Darts)
    const g = duel('h1', '2026-12-10T18:00:00Z', [leg(1, 20, false), leg(2, 15, true), leg(3, 100, false)], [leg(1, 18, true), leg(2, 21, false), leg(3, 100, false)]);
    const s = computePlayerStats([g], 'Kay');
    expect(s.dartsPerLeg).toBe(17.5); // (20+15)/2 — nicht 135/3
    const m = computeMultiStats([g], ['Kay']);
    expect(m.dartsPerLeg).toBe(17.5);
  });

  it('Solo-Spiel ohne Checkout hat kein Darts-pro-Leg (statt Weltklasse-Wert)', () => {
    const solo = { id: 's', kind: 'x01', date: '2026-10-25T17:00:00Z', players: ['Kay'], results: [{ player: 'Kay', points: 499, darts: 200, legsWon: 0, legsPlayed: 1, legs: [leg(1, 200, false)] }] };
    expect(computePlayerStats([solo], 'Kay').dartsPerLeg).toBeNull();
  });

  it('Abgebrochene Duelle ohne beendetes Leg sind kein Duell', () => {
    const fertig = duel('d1', '2026-12-10T18:00:00Z', [leg(1, 18, false), leg(2, 15, true)], [leg(1, 21, true), leg(2, 18, false)]);
    const abbruch = { id: 'd0', kind: 'x01', date: '2026-12-07T12:16:00Z', players: ['Kay', 'Marc'], results: [
      { player: 'Kay', points: 100, darts: 3, legsWon: 0, legsPlayed: 1, legs: [leg(1, 3, false)] },
      { player: 'Marc', points: 60, darts: 3, legsWon: 0, legsPlayed: 1, legs: [leg(1, 3, false)] }
    ] };
    const h = computeHeadToHead([abbruch, fertig], ['Kay'], ['Marc']);
    expect(h.games).toBe(1);
    expect(h.matches.map(m => m.id)).toEqual(['d1']);
    expect(headToHead([abbruch, fertig], 'Kay', 'Marc')).toEqual({ games: 1, winsA: 0, winsB: 1 });
  });

  it('Spiele mit 0 Darts zaehlen nicht als Spiel', () => {
    const leer = { id: 'l', kind: 'x01', date: '2026-10-24T13:00:00Z', players: ['Kay'], results: [{ player: 'Kay', points: 0, darts: 0, legsWon: 0, legsPlayed: 1 }] };
    expect(computePlayerStats([leer], 'Kay').games).toBe(0);
    expect(computeMultiStats([leer], ['Kay']).games).toBe(0);
  });

  it('gamesAsAlias vereinigt Kay + Raiserhead fuer die eigene Statistik', () => {
    const a = { id: 'a', kind: 'x01', date: '2026-12-01T10:00:00Z', players: ['Kay'], results: [{ player: 'Kay', points: 300, darts: 15, legsWon: 0, legsPlayed: 1 }], boardThrows: [{ p: 'Kay', c: '20' }] };
    const b = { id: 'b', kind: 'x01', date: '2026-12-02T10:00:00Z', players: ['Raiserhead', 'Marc'], results: [{ player: 'Raiserhead', points: 600, darts: 30, legsWon: 0, legsPlayed: 1 }, { player: 'Marc', points: 600, darts: 30, legsWon: 0, legsPlayed: 1 }] };
    const merged = gamesAsAlias([a, b], ['Kay', 'Raiserhead'], '@alle');
    const s = computePlayerStats(merged, "@alle");
    expect(s.avg3).toBe(60); // (300+600) / (15+30) Darts x 3
    expect(s.games).toBe(2);
    expect(computePlayerStats(merged, 'Marc').games).toBe(1);
    expect(merged[0].boardThrows[0].p).toBe('@alle');
    expect(a.results[0].player).toBe('Kay'); // Original unveraendert
  });
});
