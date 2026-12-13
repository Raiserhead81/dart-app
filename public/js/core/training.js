// GENERATED aus src/ — nicht hier editieren. Quelle: ../src/ (npm run sync)
// Trainingsspiele: Around the Clock, Shanghai, Bob's 27, Doubles-ATC, 25 Darts auf T20.
// Alle reine Logik + Statistik-Rohdaten (throws) fuer die Gesamtauswertung.

import { KIND_BULL, KIND_DOUBLE, KIND_TRIPLE, KIND_MISS } from './segments.js';
import { checkoutTableFull, suggestCheckout } from './checkout.js';
import { L } from './i18n.js';

export const TRAINING_TYPES = {
  atc: 'Around the Clock',
  doublesAtc: 'Doubles Around the Clock',
  shanghai: 'Shanghai',
  bob27: "Bob's 27",
  t20: '25 Darts auf T20',
  checkout: 'Checkout-Training',
  bogey: 'Bogey-Quiz'
};

export function trainingLabel(type) {
  switch (type) {
    case 'atc': return 'Around the Clock';
    case 'doublesAtc': return 'Doubles Around the Clock';
    case 'shanghai': return 'Shanghai';
    case 'bob27': return "Bob's 27";
    case 't20': return L('25 Darts auf T20', '25 Darts at T20');
    case 'checkout': return L('Checkout-Training', 'Checkout Training');
    case 'bogey': return L('Bogey-Quiz', 'Bogey Quiz');
    default: return TRAINING_TYPES[type] || type;
  }
}

export const CHECKOUT_RESTS = [170, 167, 164, 161, 160, 141, 132, 121, 110, 96, 81, 64, 40, 32];

export function newTraining(type, opts = {}) {
  const base = {
    v: 1,
    mode: 'training',
    type,
    label: trainingLabel(type),
    createdAt: opts.createdAt || new Date().toISOString(),
    throws: [],
    finished: false,
    player: opts.player || L('Spieler 1', 'Player 1')
  };
  switch (type) {
    case 'atc':
      return { ...base, targets: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 'BULL'], idx: 0 };
    case 'doublesAtc':
      return { ...base, targets: ['D1', 'D2', 'D3', 'D4', 'D5', 'D6', 'D7', 'D8', 'D9', 'D10', 'D11', 'D12', 'D13', 'D14', 'D15', 'D16', 'D17', 'D18', 'D19', 'D20', 'BULL'], idx: 0 };
    case 'shanghai':
      return { ...base, round: 1, score: 0, shanghai: false, finished: false, visit: [] };
    case 'bob27':
      return { ...base, round: 1, score: 27, maxRounds: 21, visit: [] };
    case 't20':
      return { ...base, dartsLeft: 25, hits: 0, score: 0 };
    case 'checkout':
      return { ...base, rests: [...CHECKOUT_RESTS], pos: 0, idx: 0, route: null, routeHits: 0, misses: 0, done: 0 };
    case 'bogey': {
      const BOGEYS = [159, 162, 163, 165, 166, 168, 169];
      const NORMALE = [61, 64, 81, 96, 110, 121, 132, 141, 160, 161, 164, 167, 170, 100, 107, 120, 128, 136, 146, 155];
      const fragen = [];
      for (let i = 0; i < 5; i++) fragen.push(BOGEYS[Math.floor(Math.random() * BOGEYS.length)]);
      for (let i = 0; i < 7; i++) fragen.push(NORMALE[Math.floor(Math.random() * NORMALE.length)]);
      fragen.sort(() => Math.random() - 0.5);
      return { ...base, fragen, idx: 0, score: 0, last: null, finished: false };
    }
    default:
      throw new Error(L('Unbekanntes Training: ', 'Unknown drill: ') + type);
  }
}

function isBull(thr) { return thr.k === KIND_BULL; }

function hitsTargetAtc(state, thr) {
  const t = state.targets[state.idx];
  if (t === 'BULL') return isBull(thr);
  const n = typeof t === 'number' ? t : parseInt(String(t).slice(1), 10);
  if (thr.n !== n) return false;
  if (state.type === 'doublesAtc') return thr.k === KIND_DOUBLE || isBull(thr) && n === 50;
  return true;
}

export function applyTrainingDart(state, thr) {
  if (state.finished) return { type: 'done', message: L('Training beendet', 'Drill finished') };
  state.throws.push({ ...thr });
  const ev = { type: 'ok', throw: thr };

  if (state.type === 'atc' || state.type === 'doublesAtc') {
    if (hitsTargetAtc(state, thr)) {
      state.idx++;
      ev.hit = true;
      ev.message = L('Treffer! Nächstes Ziel: ', 'Hit! Next target: ') + (state.targets[state.idx] ?? L('Ende', 'Done'));
      if (state.idx >= state.targets.length) {
        state.finished = true;
        ev.type = 'done';
        ev.message = L(`Komplett in ${state.throws.length} Darts!`, `Completed in ${state.throws.length} darts!`);
      }
    }
    return ev;
  }

  if (state.type === 't20') {
    state.dartsLeft--;
    if (thr.k === KIND_TRIPLE && thr.n === 20) { state.hits++; state.score += 60; ev.hit = true; }
    else if (thr.k !== KIND_MISS && thr.n === 20) { state.score += thr.v; }
    if (state.dartsLeft <= 0) {
      state.finished = true;
      ev.type = 'done';
      ev.message = L(`Fertig: ${state.hits}/25 Triple-20 (${state.score} Punkte)`, `Done: ${state.hits}/25 Treble 20 (${state.score} pts)`);
    }
    return ev;
  }

  if (state.type === 'shanghai') {
    const target = state.round;
    let pts = 0;
    if (thr.n === target && thr.k !== KIND_MISS) {
      pts = thr.k === KIND_TRIPLE ? 3 : thr.k === KIND_DOUBLE ? 2 : 1;
      state.score += pts;
    }
    const seg = { ...thr, pts };
    state.visit.push(seg);
    // Shanghai = Triple+Double+Single der Rundenzahl in einem Visit
    const kinds = new Set(state.visit.filter(v => v.n === target && v.k !== KIND_MISS).map(v => v.k));
    if (kinds.has(KIND_TRIPLE) && kinds.has(KIND_DOUBLE) && kinds.has('single')) {
      state.shanghai = true;
      state.finished = true;
      ev.type = 'done';
      ev.message = L('SHANGHAI! Automatischer Gesamtsieg!', 'SHANGHAI! Instant win!');
      return ev;
    }
    if (state.visit.length >= 3) {
      state.visit = [];
      if (state.round >= 7) {
        state.finished = true;
        ev.type = 'done';
        ev.message = L(`Shanghai beendet: ${state.score} Punkte`, `Shanghai finished: ${state.score} pts`);
      } else {
        state.round++;
        ev.message = L('Runde ', 'Round ') + state.round;
      }
    }
    return ev;
  }

  if (state.type === 'checkout') {
    // Route laden / weiterspielen: erwartet Segment-Code, Treffer pruefen
    if (!state.route) {
      state.route = checkoutTableFull(state.rests[state.pos]) || ['D20'];
    }
    const want = state.route[state.idx];
    const got = thr.c === '50' ? 'Bull' : thr.c;
    if (got === want) {
      state.idx++;
      state.routeHits++;
      ev.hit = true;
      ev.message = L(`${want}, weiter!`, `${want}, keep going!`);
      if (state.idx >= state.route.length) {
        state.idx = 0;
        state.route = null;
        state.done++;
        state.pos++;
        ev.message = L(`Checkout ${state.done}/${state.rests.length} geschafft!`, `Checkout ${state.done}/${state.rests.length} nailed!`);
        if (state.pos >= state.rests.length) {
          state.finished = true;
          ev.type = 'done';
          ev.message = L(`Checkout-Training fertig: ${state.routeHits} Treffer, ${state.misses} Fehler`, `Checkout drill done: ${state.routeHits} hits, ${state.misses} misses`);
        }
      }
    } else {
      state.misses++;
      ev.hit = false;
      ev.message = L(`Falsch, erwartet: ${want}`, `Missed, target: ${want}`);
    }
    return ev;
  }

  if (state.type === 'bob27') {
    const d = state.round <= 20 ? state.round : 50; // Runde 21 = Bull (D25)
    const hits = (thr.k === KIND_DOUBLE && thr.n === d) || (d === 50 && isBull(thr)) ? 1 : 0;
    state.visit.push(hits);
    ev.hit = hits > 0;
    if (state.visit.length >= 3) {
      const h = state.visit.reduce((a, b) => a + b, 0);
      state.visit = [];
      if (h === 0) {
        state.score -= 2 * d; // kompletter Miss: Abzug des Doppelwerts
      } else {
        state.score += 2 * d * h;
      }
      if (state.round >= state.maxRounds || state.score <= 0) {
        state.finished = true;
        ev.type = 'done';
        ev.message = state.score <= 0
          ? L(`Aus bei D${state.round <= 20 ? state.round : 'Bull'}, Score ${state.score}`, `Out on ${state.round <= 20 ? 'D' + state.round : 'Bull'}, score ${state.score}`)
          : L(`Bob's 27 fertig: ${state.score}`, `Bob's 27 finished: ${state.score}`);
      } else {
        state.round++;
        ev.message = L('Nächstes Doppel: ', 'Next double: ') + (state.round <= 20 ? 'D' + state.round : 'Bull');
      }
    } else {
      ev.message = hits ? L('Treffer!', 'Hit!') : L('Daneben', 'Miss');
    }
    return ev;
  }

  return ev;
}

// Zielfelder des aktuellen Wurfs als Segment-Codes (fuer die Markierung auf der Scheibe).
// Leere Liste = kein festes Ziel (Training fertig, Quiz).
export function trainingTargetCodes(state) {
  if (!state || state.finished) return [];
  const alle = n => ['' + n, 'D' + n, 'T' + n];
  switch (state.type) {
    case 'atc': {
      const t = state.targets[state.idx];
      if (t == null) return [];
      return t === 'BULL' ? ['50'] : alle(t);
    }
    case 'doublesAtc': {
      const t = state.targets[state.idx];
      if (t == null) return [];
      return t === 'BULL' ? ['50'] : [String(t)];
    }
    case 'shanghai': return alle(state.round);
    case 'bob27': return state.round <= 20 ? ['D' + state.round] : ['50'];
    case 't20': return ['T20'];
    case 'checkout': {
      const route = state.route || checkoutTableFull(state.rests[state.pos]) || ['D20'];
      const want = route[state.route ? state.idx : 0];
      if (!want) return [];
      return [want === 'Bull' ? '50' : String(want)];
    }
    default: return [];
  }
}

// Kenzahlen eines Trainings
export function trainingSummary(state) {
  const t = state.throws;
  switch (state.type) {
    case 'atc':
    case 'doublesAtc': {
      const done = state.finished;
      return {
        headline: done ? L(`${state.throws.length} Darts bis komplett`, `Completed in ${state.throws.length} darts`) : L(`Ziel ${state.idx + 1}/${state.targets.length}`, `Target ${state.idx + 1}/${state.targets.length}`),
        detail: done ? null : L(`${state.targets[state.idx]} als nächstes`, `Next up: ${state.targets[state.idx]}`),
        darts: t.length,
        progress: state.idx / state.targets.length
      };
    }
    case 't20':
      return {
        headline: L(`${state.hits}/25 Triple-20`, `${state.hits}/25 Treble 20`),
        detail: L(`${state.score} Punkte, Quote ${Math.round((state.hits / Math.max(1, 25 - state.dartsLeft)) * 100)}%`, `${state.score} pts, hit rate ${Math.round((state.hits / Math.max(1, 25 - state.dartsLeft)) * 100)}%`),
        darts: t.length,
        progress: 1 - state.dartsLeft / 25
      };
    case 'shanghai':
      return { headline: L(`${state.score} Punkte`, `${state.score} pts`), detail: L(`Runde ${state.round}/7`, `Round ${state.round}/7`), darts: t.length, progress: (state.round - 1) / 7 };
    case 'bob27':
      return { headline: `Score ${state.score}`, detail: L(`Doppel ${state.round <= 20 ? state.round : 'Bull'}`, `Double ${state.round <= 20 ? state.round : 'Bull'}`), darts: t.length, progress: state.round / 21 };
    case 'checkout':
      return { headline: L(`${state.done}/${state.rests.length} Reste`, `${state.done}/${state.rests.length} checkouts`), detail: L(`${state.routeHits} Treffer, ${state.misses} Fehler`, `${state.routeHits} hits, ${state.misses} misses`), darts: t.length, progress: state.done / state.rests.length, score: state.routeHits, dartsOnTarget: state.routeHits };
    case 'bogey':
      return { headline: state.score + '/' + state.fragen.length + L(' richtig', ' correct'), detail: L('Frage ', 'Question ') + Math.min(state.idx + 1, state.fragen.length) + '/' + state.fragen.length, darts: state.fragen.length, progress: state.fragen.length ? state.idx / state.fragen.length : 0, score: state.score, richtig: state.score };
    default:
      return { headline: '-', detail: '', darts: t.length, progress: 0 };
  }
}

const BOGEY_IMPOSSIBLE = new Set([159, 162, 163, 165, 166, 168, 169]);

export function applyBogeyAnswer(state, finishbar) {
  const rest = state.fragen[state.idx];
  const echt = !BOGEY_IMPOSSIBLE.has(rest);
  const richtig = echt === finishbar;
  if (richtig) state.score++;
  state.last = { rest, richtig, route: echt ? (suggestCheckout(rest, 3) || []).join(' ') : L('nicht finishbar', 'not finishable') };
  state.idx++;
  state.throws.push({ p: state.player, c: 'quiz', k: finishbar ? 'ja' : 'nein', n: rest, v: richtig ? 1 : 0 });
  if (state.idx >= state.fragen.length) {
    state.finished = true;
    return { type: 'done', message: L(state.score + ' von ' + state.fragen.length + ' richtig', state.score + ' of ' + state.fragen.length + ' correct') };
  }
  return { type: 'ok' };
}
