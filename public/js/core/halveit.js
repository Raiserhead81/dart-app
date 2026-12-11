// GENERATED aus src/ — nicht hier editieren. Quelle: ../src/ (npm run sync)
import { L } from './i18n.js';
export const HALVE_TARGETS = [20, 19, 18, 17, 16, 15, 25];

export function newHalveIt(opts = {}) {
  const players = (opts.players && opts.players.length ? opts.players : [L('Spieler 1', 'Player 1')]).map((name, i) => ({ i, name }));
  return {
    v: 1,
    mode: 'halveit',
    createdAt: opts.createdAt || new Date().toISOString(),
    players,
    points: players.map(() => 0),
    hits: players.map(() => 0),
    round: 0,
    current: 0,
    dartsInTurn: 0,
    visitHits: 0,
    winner: null,
    finished: false
  };
}

export function applyHalveDart(state, thr) {
  if (state.finished) return { type: 'match', winner: state.winner };
  const target = HALVE_TARGETS[state.round];
  const p = state.current;
  const getroffen = thr.n === target && thr.k !== 'miss';
  let ev = { type: 'dart' };
  if (getroffen) { state.points[p] += thr.v; state.hits[p]++; state.visitHits++; }
  state.dartsInTurn++;
  if (state.dartsInTurn >= 3) {
    if (state.visitHits === 0 && state.points[p] > 0) {
      state.points[p] = Math.floor(state.points[p] / 2);
      ev = { type: 'dart', halved: true };
    }
    state.dartsInTurn = 0;
    state.visitHits = 0;
    state.current = (state.current + 1) % state.players.length;
    if (state.current === 0) {
      state.round++;
      if (state.round >= HALVE_TARGETS.length) {
        state.finished = true;
        const max = Math.max(...state.points);
        const beste = state.players.map((_, i) => i).filter(i => state.points[i] === max);
        state.winner = beste.length === 1
          ? beste[0]
          : beste.reduce((a, i) => state.hits[i] > state.hits[beste[a]] ? i : a, 0);
        ev = { type: 'match', winner: state.winner };
      }
    }
  }
  return ev;
}
