// GENERATED aus src/ — nicht hier editieren. Quelle: ../src/ (npm run sync)
// Echte Darts-Benchmarks und Wochenplan: jede Zahl messbar, jede Einordnung ehrlich.
import { L } from './i18n.js';

function avgLevels() {
  return [
    { min: 80, label: L('Profi-Niveau', 'Pro Level'), note: L('Turnier-Standard (80+)', 'Tournament standard (80+)'), next: null },
    { min: 60, label: L('Sehr gut', 'Very Good'), note: L('Club-Spitze (60 bis 79)', 'Top club player (60–79)'), next: 80 },
    { min: 40, label: L('Hobby', 'Club / Hobby'), note: L('solider Freizeitspieler (40 bis 59)', 'Solid casual player (40–59)'), next: 60 },
    { min: 0, label: L('Anfänger', 'Beginner'), note: L('Basis steht', 'Building the basics'), next: 40 }
  ];
}

export function avgToLevel(avg) {
  if (avg == null) return { label: L('Offen', 'Open'), note: L('noch keine Daten', 'No data yet'), next: 40 };
  for (const l of avgLevels()) if (avg >= l.min) return { ...l, value: avg };
  return { label: L('Anfänger', 'Beginner'), note: L('Basis steht', 'Building the basics'), next: 40, value: avg };
}

// Checkout-%-Ziele pro Level
export function checkoutToLevel(pct) {
  if (pct == null) return { label: L('Offen', 'Open'), next: 25 };
  if (pct >= 50) return { label: L('Sehr gut', 'Very Good'), note: L('50%+ heißt: Legs laufen dir zu', '50%+ means legs fall your way'), next: 60, value: pct };
  if (pct >= 35) return { label: L('Gut', 'Good'), note: L('solide im Finish', 'Solid on the finish'), next: 50, value: pct };
  if (pct >= 25) return { label: 'OK', note: L('Ausbaufähig', 'Room to grow'), next: 35, value: pct };
  return { label: L('Schwach', 'Weak'), note: L('hier liegen die meisten verlorenen Legs', 'Most lost legs happen here'), next: 25, value: pct };
}

// Doppel-%-Ziele
export function doublesToLevel(pct) {
  if (pct == null) return { label: L('Offen', 'Open'), next: 20 };
  if (pct >= 40) return { label: L('Sehr gut', 'Very Good'), next: 50, value: pct };
  if (pct >= 30) return { label: L('Gut', 'Good'), next: 40, value: pct };
  if (pct >= 20) return { label: 'OK', next: 30, value: pct };
  return { label: L('Schwach', 'Weak'), next: 20, value: pct };
}

// T20-%-Ziele
export function t20ToLevel(pct) {
  if (pct == null) return { label: L('Offen', 'Open'), next: 8 };
  if (pct >= 15) return { label: L('Sehr gut', 'Very Good'), note: L('konstantes Triple-Hitting', 'Consistent treble hitting'), next: 20, value: pct };
  if (pct >= 12) return { label: L('Gut', 'Good'), note: L('über Club-Durchschnitt', 'Above club average'), next: 15, value: pct };
  if (pct >= 8) return { label: 'OK', note: L('Basis da', 'Good foundation'), next: 12, value: pct };
  return { label: L('Schwach', 'Weak'), note: L('Scoring kostet Legs', 'Scoring is costing legs'), next: 8, value: pct };
}

// First-9-Ziel: 2 Punkte unter dem Schnitt ist ein guter Einstieg
export function first9Verdict(avg, first9) {
  if (avg == null || first9 == null) return { label: L('Offen', 'Open') };
  const diff = Math.round((avg - first9) * 10) / 10;
  if (diff > 5) return { label: L('Langsamer Starter', 'Slow Starter'), note: L(`${diff} Pkt unter Schnitt`, `${diff} pts below avg`), target: Math.round(avg) };
  if (diff < -3) return { label: L('Starker Einstieg', 'Fast Starter'), note: L('du startest besser als dein Schnitt', 'You open stronger than your avg'), target: Math.round(avg) };
  return { label: L('Konstant', 'Consistent'), note: L('stabiler Start', 'Steady opening'), target: Math.round(avg) };
}

// ---------- Wochenplan: 3 Sessions aus den Schwaechen ----------
function getDrills() {
  return {
    doubles: {
      title: L('Doppel-Session (20 Min)', 'Doubles Session (20 min)'),
      minutes: 20,
      training: 'doublesAtc',
      plan: [
        L('10 Aufwärm-Darts auf D20', '10 warm-up darts at D20'),
        L('30 Darts auf D20/D19 im Wechsel: 12 Treffer = geschafft', '30 darts alternating D20/D19: 12 hits = pass'),
        L('3 Runden Around-the-Clock auf Doubles (D1 bis D10)', '3 rounds Around the Clock on Doubles (D1 to D10)')
      ],
      pass: L('12/30 Treffer auf D20/D19', '12/30 hits on D20/D19'),
      world: L('15+/30 (50%+) auf D20/D19', '15+/30 (50%+) on D20/D19')
    },
    checkout: {
      title: L('Checkout-Session (20 Min)', 'Checkout Session (20 min)'),
      minutes: 20,
      training: 'checkout',
      plan: [
        L('5 Standard-Reste je 3 Visits: 40, 32, 36, 50, 64', '5 key checkouts, 3 visits each: 40, 32, 36, 50, 64'),
        L('Checkout-Training 61 bis 100 komplett durchgehen', 'Run through Checkout Training 61–100'),
        L("Bob's 27 komplett spielen (21 Runden)", "Play a full Bob's 27 (21 rounds)")
      ],
      pass: L('3/5 Reste ausgemacht, Bob\'s 27 über 0', "3/5 finishes checked out, Bob's 27 above 0"),
      world: L('5/5 Reste, Bob\'s 27 über 60', "5/5 finishes, Bob's 27 above 60")
    },
    scoring: {
      title: L('Scoring-Session (20 Min)', 'Scoring Session (20 min)'),
      minutes: 20,
      training: 't20',
      plan: [
        L('25 Darts auf T20: 8 Treffer = solide, 12 = stark', '25 darts at T20: 8 hits = solid, 12 = strong'),
        L('25 Darts auf T19: sauberer Wechsel bei Block', '25 darts at T19: clean switch when blocked'),
        L('3 Visits aufs Ziel "100+": 2 von 3 Visits über 100', '3 visits aiming for 100+: 2 of 3 visits over 100')
      ],
      pass: L('8/25 auf T20', '8/25 on T20'),
      world: L('12+/25 auf T20', '12+/25 on T20')
    },
    t20: {
      title: L('T20-Fokus (20 Min)', 'T20 Focus (20 min)'),
      minutes: 20,
      training: 't20',
      plan: [
        L('3 Blöcke à 25 Darts strikt auf T20 (Pausen 60s)', '3 blocks of 25 darts strictly at T20 (60s rest)'),
        L('Ziel pro Block: 8 Treffer, Steigerung +2 gegen letzten Lauf', 'Target per block: 8 hits, +2 over your previous run')
      ],
      pass: L('mind. 1 Block mit 10+/25 T20', 'At least 1 block with 10+/25 T20'),
      world: L('Durchschnitt 12+/25 über 3 Blöcke', 'Average 12+/25 across 3 blocks')
    },
    first9: {
      title: L('Warmup-Routine (20 Min)', 'Warm-Up Routine (20 min)'),
      minutes: 20,
      training: 'atc',
      plan: [
        L('1x Around the Clock Singles vor jedem Match (Pflicht)', '1x Around the Clock Singles before every match'),
        L('5x 9-Dart-Einstiege spielen: Schnitt ≥ Gesamt-Avg', '5x 9-dart starts: keep average ≥ overall avg')
      ],
      pass: L('Around the Clock unter 35 Darts', 'Around the Clock under 35 darts'),
      world: L('Around the Clock unter 25 Darts', 'Around the Clock under 25 darts')
    }
  };
}

// Baut aus der Analyse einen Wochenplan (3 Sessions: 2x Hauptschwaeche/Nr.2 + 1x Grundlagen)
export function buildWeeklyPlan(analysis) {
  const DRILLS = getDrills();
  const keys = (analysis.weaknesses || []).map(w => w.key).filter(k => DRILLS[k]);
  const picked = [];
  for (const k of keys) {
    if (!picked.includes(k)) picked.push(k);
    if (picked.length === 2) break;
  }
  const defaults = ['doubles', 'scoring', 'checkout'];
  for (const d of defaults) {
    if (picked.length >= 3) break;
    if (!picked.includes(d)) picked.push(d);
  }
  return picked.slice(0, 3).map((k, idx) => ({
    day: idx + 1,
    key: k,
    ...DRILLS[k]
  }));
}

// Wochenvergleich in einem lesbaren Satz: "Doppel-Quote: 30%, 6 Punkte besser als in der Vorwoche (24%)".
// 13.12.: vorher "Doppel-% letzte 2 Wochen: 0% (33% -> 33%)", das las sich wie eine Quote von 0%.
export function fortniteLine(prevPct, curPct, label) {
  if (prevPct == null || curPct == null) {
    return L(`${label}: noch kein Vergleich zur Vorwoche`, `${label}: no comparison with last week yet`);
  }
  const d = curPct - prevPct;
  if (d === 0) return L(`${label}: ${curPct}%, wie in der Vorwoche`, `${label}: ${curPct}%, same as last week`);
  const n = Math.abs(d);
  return L(
    `${label}: ${curPct}%, ${n} ${n === 1 ? 'Punkt' : 'Punkte'} ${d > 0 ? 'besser' : 'schwächer'} als in der Vorwoche (${prevPct}%)`,
    `${label}: ${curPct}%, ${n} ${n === 1 ? 'point' : 'points'} ${d > 0 ? 'up' : 'down'} on last week (${prevPct}%)`
  );
}
