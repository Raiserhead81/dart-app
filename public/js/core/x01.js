// GENERATED aus src/ — nicht hier editieren. Quelle: ../src/ (npm run sync)
// X01-Engine: 101/170/301/501/701/1001, Double-Out (Standard an), Double-In optional,
// 1-4 Spieler lokal, "first to N legs". Reine Logik, State = plain JSON (Server-Sync).

import { makeThrow, isDoubleLike } from './segments.js';
import { L } from './i18n.js';

export function newX01(opts = {}) {
  const players = (opts.players && opts.players.length ? opts.players : [L('Spieler 1', 'Player 1')]).map((name, i) => ({ i, name }));
  const start = opts.start || 501;
  const n = players.length;
  return {
    v: 1,
    mode: 'x01',
    id: opts.id || null,
    createdAt: opts.createdAt || new Date().toISOString(),
    start,
    doubleOut: opts.doubleOut !== false,
    doubleIn: opts.doubleIn === true,
    firstTo: opts.firstTo || 1,
    setsTo: opts.setsTo || 0,        // 0 = nur Legs (keine Sets); 3/5/7 = Best of N Sets
    players,
    current: 0,
    legsWon: players.map(() => 0),
    setsWon: players.map(() => 0),
    winner: -1,
    finished: false,
    throws: players.map(() => []),   // alle Wuerfe mit Segment (Statistik-Rohdaten)
    visits: [],                      // abgeschlossene Aufnahmen (Avg/First9/Double-Quote)
    legEvents: [],
    leg: {
      remaining: Array.from({ length: n }, () => start),
      started: players.map(() => !opts.doubleIn),
      visit: [],
      visitThrows: [],
      visitStart: start,
      starter: 0,
      legNo: 1,
      dartsInLeg: players.map(() => 0),
      won: -1
    }
  };
}

function isBust(state, remaining, thr) {
  const nr = remaining - thr.v;
  if (nr < 0) return true;
  if (nr === 1 && state.doubleOut) return true;
  if (nr === 0 && state.doubleOut && !isDoubleLike(thr)) return true;
  return false;
}

function nextPlayer(state) {
  return (state.current + 1) % state.players.length;
}

// PDC Playing Rules 5.2/5.3: Der Starter wechselt JEDES Leg (ungeachtet, wer gewinnt).
// Nur das erste Leg wird per Bull (naechster zum Bull) entschieden.
function nextLegStarter(state) {
  return (state.leg.starter + 1) % state.players.length;
}

function resetLeg(state, starter) {
  const n = state.players.length;
  state.leg = {
    remaining: Array.from({ length: n }, () => state.start),
    started: Array.from({ length: n }, () => !state.doubleIn),
    visit: [],
    visitThrows: [],
    visitStart: state.start,
    starter,
    legNo: state.leg.legNo + 1,
    dartsInLeg: Array.from({ length: n }, () => 0),
    won: -1
  };
  state.current = starter;
}

function pushVisit(state, p, hit) {
  const leg = state.leg;
  const darts = leg.visitThrows.length;
  if (darts === 0) return;
  state.visits.push({
    p,
    leg: leg.legNo,
    points: hit ? leg.visitStart : (leg.visitStart - leg.remaining[p]),
    darts,
    codes: leg.visit.slice(), // Wurf-Codes der Aufnahme (fuer Wuerfe-Anzeige)
    doubleHits: leg.visitThrows.filter(t => isDoubleLike(t)).length,
    atDouble: leg.visitThrows.filter(t => t.atD).length, // Darts aufs Doppel (Checkout-Chancen)
    atRests: leg.visitThrows.filter(t => t.atD).map(t => t.atRest),
    phase: (hit || (leg.visitStart <= 50 && state.doubleOut)) ? 'finish' : 'score',
    hit
  });
}

function endVisit(state) {
  const leg = state.leg;
  leg.visit = [];
  leg.visitThrows = [];
  state.current = nextPlayer(state);
  leg.visitStart = leg.remaining[state.current];
}

// Sets-Helfer: Best of N -> benoetigte Set-Siege
export function setsNeeded(state) {
  return state.setsTo ? Math.ceil(state.setsTo / 2) : 0;
}

// Ein Dart anwenden. Liefert Event fuer UI:
// { type: 'ok'|'noin'|'bust'|'turn'|'leg'|'set'|'match', player, throw, message, darts? }
export function applyDart(state, thr) {
  if (state.finished) return { type: 'match', message: L('Spiel beendet', 'Match finished') };
  const t = thr && thr.k ? thr : makeThrow('miss', 0);
  const p = state.current;
  const leg = state.leg;
  const ev = { type: 'ok', player: p, throw: t };

  // Double-In: Darts vor dem ersten Doppel zahlen nichts
  if (!leg.started[p]) {
    if (!isDoubleLike(t)) {
      state.throws[p].push({ ...t, v: 0, noScore: true, leg: leg.legNo });
      leg.dartsInLeg[p]++;
      leg.visit.push(t.c);
      leg.visitThrows.push({ ...t, v: 0 });
      if (leg.visit.length >= 3) {
        pushVisit(state, p, false);
        endVisit(state);
        return { ...ev, type: 'turn', message: L('Kein Doppel, keine Punkte', 'No double, no score') };
      }
      return { ...ev, type: 'noin', message: L('Double-In: kein Score', 'Double-In: no score') };
    }
    leg.started[p] = true;
  }

  // KAY 05.12.: Doppel-Versuch = Rest vor diesem Dart ist mit EINEM Dart checkbar (2-40 gerade, 50)
  const restVor = leg.remaining[p];
  const atD = !!state.doubleOut && (restVor === 50 || (restVor >= 2 && restVor <= 40 && restVor % 2 === 0));

  if (isBust(state, leg.remaining[p], t)) {
    state.throws[p].push({ ...t, bust: true, leg: leg.legNo, atD, atRest: atD ? restVor : undefined });
    leg.dartsInLeg[p]++;
    leg.visit.push(t.c);
    leg.visitThrows.push({ ...t, atD, atRest: atD ? restVor : undefined });
    leg.remaining[p] = leg.visitStart;
    pushVisit(state, p, false); // Bust-Aufnahme zaehlt 0 Punkte
    endVisit(state);
    return { ...ev, type: 'bust', message: 'BUST' };
  }

  leg.remaining[p] -= t.v;
  state.throws[p].push({ ...t, leg: leg.legNo, atD, atRest: atD ? restVor : undefined });
  leg.dartsInLeg[p]++;
  leg.visit.push(t.c);
  leg.visitThrows.push({ ...t, atD, atRest: atD ? restVor : undefined });

  if (leg.remaining[p] === 0) {
    const dartsUsed = leg.dartsInLeg[p];
    pushVisit(state, p, true);
    state.legEvents.push({
      legNo: leg.legNo,
      winner: p,
      darts: dartsUsed,
      starter: leg.starter,
      set: state.setsTo ? state.setsWon.reduce((x, y) => x + y, 0) + 1 : null, // KAY 17.12.: Satz-Nummer fuer Satz-Statistik
      remainingEnds: [...leg.remaining],
      finishedAt: new Date().toISOString()
    });
    state.legsWon[p]++;
    if (state.setsTo) {
      // SETS-Modus: legsWon zaehlt nur im AKTUELLEN Set; firstTo = Legs je Set.
      const needed = setsNeeded(state);
      if (state.legsWon[p] >= state.firstTo) {
        state.setsWon[p]++;
        if (state.setsWon[p] >= needed) {
          state.finished = true;
          state.winner = p;
          return { ...ev, type: 'match', message: L(`${state.players[p].name} gewinnt das Spiel ${state.setsWon[0]}-${state.setsWon[1] ?? 0} in Sets!`, `${state.players[p].name} wins the match ${state.setsWon[0]}-${state.setsWon[1] ?? 0} in sets!`), darts: dartsUsed, sets: [...state.setsWon] };
        }
        state.legsWon = state.players.map(() => 0); // neues Set: Legs bei 0
        const starter = nextLegStarter(state);
        resetLeg(state, starter);
        return { ...ev, type: 'set', message: `SET! ${state.players[p].name} ${state.setsWon[0]}-${state.setsWon[1] ?? 0}`, darts: dartsUsed, sets: [...state.setsWon] };
      }
      const starter = nextLegStarter(state);
      resetLeg(state, starter);
      return { ...ev, type: 'leg', message: L(`Leg an ${state.players[p].name} (${dartsUsed} Darts)`, `Leg to ${state.players[p].name} (${dartsUsed} darts)`), darts: dartsUsed };
    }
    if (state.legsWon[p] >= state.firstTo) {
      state.finished = true;
      state.winner = p;
      return { ...ev, type: 'match', message: L(`${state.players[p].name} gewinnt das Spiel!`, `${state.players[p].name} wins the match!`), darts: dartsUsed };
    }
    const starter = nextLegStarter(state);
    resetLeg(state, starter);
    return { ...ev, type: 'leg', message: L(`Leg an ${state.players[p].name} (${dartsUsed} Darts)`, `Leg to ${state.players[p].name} (${dartsUsed} darts)`), darts: dartsUsed };
  }

  if (leg.visit.length >= 3) {
    pushVisit(state, p, false);
    endVisit(state);
    return { ...ev, type: 'turn', message: 'Wechsel' };
  }
  return ev;
}

// Checkout-Vorschlag-Kontext fuer den Spieler am Zug
export function currentCheckoutHint(state, dartsLeft) {
  if (!state.doubleOut) return null;
  const rest = state.leg.remaining[state.current];
  if (rest > 170 || rest < 2) return null;
  return { rest, dartsLeft };
}

// KAY: Average IMMER sichtbar, 2 Zahlen — aktueller Leg + gesamtes Match (11.11.).
// Leg-O: Punkte im laufenden Leg / Darts im Leg (dartsInLeg zaehlt laufenden Visit live).
// Match-O: Punkte aller Legs (legEvents.remainingEnds + aktuelle Leg) / alle Darts (throws).
export function averages(state, i) {
  const leg = state.leg;
  const legDarts = leg.dartsInLeg[i];
  const legScored = Math.max(0, state.start - leg.remaining[i]);
  let matchScored = legScored;
  for (const le of state.legEvents || []) {
    matchScored += le.winner === i ? state.start : Math.max(0, state.start - ((le.remainingEnds || [])[i] ?? state.start));
  }
  const matchDarts = state.throws[i].length;
  const r1 = legDarts > 0 ? Math.round(legScored / legDarts * 3 * 10) / 10 : null;
  const r2 = matchDarts > 0 ? Math.round(matchScored / matchDarts * 3 * 10) / 10 : null;
  return { leg: r1, match: r2 };
}

export function cloneState(state) {
  return JSON.parse(JSON.stringify(state));
}

// KAY-NEU: gemerkte Voreinstellung fuer "Neues Spiel" (zuletzt genutzte Kombi wird
// gespeichert und vorausgewaehlt — Kay tippt dann nur noch auf Start).
export function setupFromSettings(settings = {}) {
  return {
    mode: settings.lastMode || 'x01',
    start: settings.lastStart || 501,
    firstTo: settings.lastFirstTo || 3,   // ohne Sets: Legs fuers Match; mit Sets: Legs pro Satz
    setsTo: settings.lastSetsTo || 0      // 0 = Keine Sets; 3/5/7 = Best of N Sets
  };
}
