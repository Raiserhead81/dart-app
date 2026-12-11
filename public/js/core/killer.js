// GENERATED aus src/ — nicht hier editieren. Quelle: ../src/ (npm run sync)
import { L } from './i18n.js';
export const KILLER_FIELDS = [15, 16, 17, 18, 19, 20, 25];

export function newKiller(opts = {}) {
  const players = (opts.players && opts.players.length ? opts.players : [L('Spieler 1', 'Player 1')]).map((name, i) => ({ i, name }));
  return {
    v: 1,
    mode: 'killer',
    createdAt: opts.createdAt || new Date().toISOString(),
    players,
    felder: players.map(() => null),
    marks: players.map(() => 0),
    lives: players.map(() => 3),
    phase: 'wahl',
    wahlIdx: 0,
    current: 0,
    dartsInTurn: 0,
    winner: null,
    finished: false
  };
}

export function killerChooseField(state, feld) {
  if (state.phase !== 'wahl') return { type: 'taken' };
  if (!KILLER_FIELDS.includes(feld)) return { type: 'taken' };
  if (state.felder.includes(feld)) return { type: 'taken' };
  state.felder[state.wahlIdx] = feld;
  state.wahlIdx++;
  if (state.wahlIdx >= state.players.length) { state.phase = 'spiel'; state.current = 0; }
  return { type: 'ok' };
}

function lebende(state) {
  return state.players.filter((_, i) => state.lives[i] > 0).length;
}

export function applyKillerDart(state, thr) {
  if (state.finished) return { type: 'match', winner: state.winner };
  const p = state.current;
  if (state.lives[p] <= 0) {
    state.dartsInTurn = 0;
    do { state.current = (state.current + 1) % state.players.length; } while (state.lives[state.current] <= 0 && lebende(state) > 1);
    return { type: 'dart', skipped: true };
  }
  const feld = thr.n;
  const getroffen = KILLER_FIELDS.includes(feld) && thr.k !== 'miss';
  let ev = { type: 'dart' };
  if (getroffen) {
    const istKiller = state.marks[p] >= 3;
    if (feld === state.felder[p]) {
      if (istKiller) { state.lives[p]--; ev.msg = L('Eigenes Feld, Leben weg', 'Own number, lost a life'); }
      else { state.marks[p]++; if (state.marks[p] === 3) ev.msg = 'KILLER!'; }
    } else if (istKiller) {
      const opfer = state.felder.indexOf(feld);
      if (opfer >= 0 && opfer !== p && state.lives[opfer] > 0) {
        state.lives[opfer]--;
        ev.msg = L('Treffer auf ', 'Hit on ') + state.players[opfer].name;
      }
    }
  }
  state.dartsInTurn++;
  if (state.dartsInTurn >= 3) {
    state.dartsInTurn = 0;
    do { state.current = (state.current + 1) % state.players.length; } while (state.lives[state.current] <= 0 && lebende(state) > 1);
    const lebend = state.players.map((_, i) => i).filter(i => state.lives[i] > 0);
    if (lebend.length <= 1) {
      state.finished = true;
      state.winner = lebend[0] ?? null;
      ev = { type: 'match', winner: state.winner };
    }
  }
  return ev;
}
