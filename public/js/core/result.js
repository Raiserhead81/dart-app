// GENERATED aus src/ — nicht hier editieren. Quelle: ../src/ (npm run sync)
// Baut aus einem beendeten (oder laufenden) X01-State den Game-Record:
// pro Spieler Result mit Kennzahlen + Board-Wuerfe fuer Heatmap. Reine Funktion.

import { isDoubleLike } from './segments.js';
import { computeMatchStats } from './matchstats.js';

export function buildX01GameRecord(state, meta = {}) {
  const n = state.players.length;
  const results = state.players.map((pl, p) => {
    // Legs, an denen der Spieler teilnahm = Anzahl Legs, die seit seinem letzten Start liefen
    const darts = state.throws[p].filter(t => !t.noScore).length + state.throws[p].filter(t => t.noScore).length;
    const totalDarts = state.throws[p].length;
    // Punkte: Start x gespielte Legs minus Rest-Endstaende
    const legsPlayed = countLegsPlayed(state, p);
    let points = state.start * legsPlayed;
    for (const le of state.legEvents) {
      points -= le.remainingEnds[p];
    }
    if (!state.finished) points -= state.leg.remaining[p]; // laufendes Leg

    // Visits dieses Spielers
    const visits = state.visits.filter(v => v.p === p);
    let c100 = 0, c140 = 0, c180 = 0, best = 0;
    for (const v of visits) {
      if (v.points >= 180) c180++;
      else if (v.points >= 140) c140++;
      else if (v.points >= 100) c100++;
      best = Math.max(best, v.points);
    }

    // First 9: erste 3 Visits jedes Legs
    const byLeg = new Map();
    for (const v of visits) {
      if (!byLeg.has(v.leg)) byLeg.set(v.leg, []);
      byLeg.get(v.leg).push(v);
    }
    let f9p = 0, f9d = 0;
    for (const list of byLeg.values()) {
      let d = 0;
      for (const v of list.slice(0, 3)) {
        if (d + v.darts > 9) {
          const take = 9 - d;
          if (take > 0) { f9p += Math.round(v.points * take / v.darts); f9d += take; d = 9; }
        } else {
          f9p += v.points; f9d += v.darts; d += v.darts;
        }
        if (d >= 9) break;
      }
    }

    const dubs = { hits: 0, attempts: 0 };
    const co = { hits: 0, attempts: 0 };
    for (const v of visits) {
      if (v.atDouble != null) {
        // KAY 05.12.: echte Doppel-Quote: Darts aufs Doppel vs. Checkouts
        dubs.attempts += v.atDouble;
        if (v.hit) dubs.hits++;
        if (v.atDouble > 0) { co.attempts++; if (v.hit) co.hits++; }
      } else if (v.phase === 'finish') { // Alt-Daten ohne atDouble
        dubs.attempts += v.darts;
        dubs.hits += v.doubleHits;
        co.attempts++;
        if (v.hit) co.hits++;
      }
    }
    const ranges = { '2-40': { h: 0, a: 0 }, '41-80': { h: 0, a: 0 }, '81-120': { h: 0, a: 0 }, '121-170': { h: 0, a: 0 } };
    // E6: Match-Replay - je Spieler Punkte/Darts je Leg aus visits
    const legs = [];
    const legMap = new Map();
    for (const v of visits) {
      const key = v.leg + ':' + v.p;
      if (!legMap.has(key)) { const e = { leg: v.leg, p: v.p, points: 0, darts: 0, won: false }; legMap.set(key, e); legs.push(e); }
      const e = legMap.get(key);
      e.points += v.points || 0;
      e.darts += v.darts || 0;
      if (v.hit) e.won = true;
    }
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

    return {
      player: pl.name,
      won: state.winner === p,
      legsWon: state.legsWon[p],
      legsPlayed,
      points,
      darts: totalDarts,
      avg3: totalDarts > 0 ? Math.round(points / totalDarts * 3 * 10) / 10 : null,
      first9: { points: f9p, darts: f9d },
      doubles: dubs,
      checkouts: co, ranges, legs,
      counts: { c100, c140, c180 },
      bestVisit: best,
      visits: visits.length
    };
  });

  // KAY 17.12.: Profi-Kennzahlen fuer Abend-/Verlaufsstatistik mitspeichern
  try {
    const ms = computeMatchStats(state);
    ms.players.forEach((m, p) => Object.assign(results[p], {
      hiCO: m.hiCO || null, tonCO: m.tonCO, bestLeg: m.bestLeg, coDarts: m.coAtt, coHitsDarts: m.coHits,
      holds: m.holds, breaks: m.breaks, c60: m.c60, first9avg: m.first9
    }));
  } catch (e) { /* Statistik darf das Speichern nie brechen */ }

  const boardThrows = [];
  for (let p = 0; p < n; p++) {
    for (const t of state.throws[p]) {
      if (t.k === 'sum' || t.noScore) continue;
      boardThrows.push({ p: state.players[p].name, c: t.c, k: t.k, n: t.n, v: t.v, ...(t.atD && t.atRest != null ? { r: t.atRest } : {}) }); // r = Rest vor Doppel-Dart (Ziel bekannt)
    }
  }

  return {
    id: meta.id || state.id,
    kind: 'x01',
    mode: 'x01',
    label: `${state.start}${state.doubleOut ? ' Double Out' : ''}${state.doubleIn ? ' Double In' : ''}`,
    date: meta.date || state.createdAt,
    online: !!meta.online,
    players: state.players.map(p => p.name),
    // KAY 11.11.: Account-Zuordnung je Spieler (null = rein lokaler Spieler) —
    // Server stellt das Spiel damit allen BETEILIGTEN Accounts bereit.
    accountIds: state.accountIds || state.players.map(() => null),
    results,
    boardThrows
  };
}

function countLegsPlayed(state, p) {
  // Ein Spieler spielt in einem Leg, sobald er an der Reihe war (starter + Rotation).
  let count = 0;
  const players = state.players.length;
  const totalLegs = state.legEvents.length + (state.finished ? 0 : 1);
  for (let i = 0; i < totalLegs; i++) count++; // Rotation: jeder kommt in jedem Leg dran
  return Math.min(count, totalLegs);
}

// Engine-State um Visit-Records ergaenzen (wird beim Visit-Abschluss aufgerufen)
export function pushVisit(state, p, points, darts, thrList, hit) {
  const leg = state.leg;
  state.visits.push({
    p,
    leg: leg.legNo,
    points,
    darts,
    doubleHits: thrList.filter(t => isDoubleLike(t)).length,
    phase: (leg.visitStart <= 50 && state.doubleOut) ? 'finish' : 'score',
    hit
  });
}
