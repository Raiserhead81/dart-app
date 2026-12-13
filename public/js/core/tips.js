// GENERATED aus src/ — nicht hier editieren. Quelle: ../src/ (npm run sync)
// Konkrete, direkt umsetzbare Trainings-Tipps fuer jede Schwaeche aus analysis.js.
// KAY-BEFUND: Jede Schwaeche bekommt einen EIGENEN Drill (kein identischer Text zweimal!).
import { L } from './i18n.js';

function getCatalog() {
  return {
    doubles: {
      title: L('Doppel gezielt festigen', 'Lock in your doubles'),
      text: L(
        'Spiele 10 Minuten "Doubles Around the Clock" oder wirf je 3 Darts auf D16, D20, D8 und D10 im Wechsel. Regel: erst weiter, wenn ein Dart sitzt.',
        'Play 10 minutes of Doubles Around the Clock, or throw 3 darts each at D16, D20, D8, and D10 in rotation. Rule: only move on after hitting the double.'
      ),
      training: 'doublesAtc',
      trainingLabel: L('Doubles Around the Clock', 'Doubles Around the Clock')
    },
    checkout: {
      title: L('Standard-Checkouts automatisieren', 'Automate standard checkouts'),
      text: L(
        'Trainiere die häufigsten Reste (32, 40, 36, 24, 50, 61 bis 100) mit dem Checkout-Training. Immer denselben Weg spielen, damit unter Druck nichts überlegt werden muss.',
        'Drill the most common finishes (32, 40, 36, 24, 50, 61–100) with Checkout Training. Stick to one route per score so you never hesitate under pressure.'
      ),
      training: 'checkout',
      trainingLabel: L('Checkout-Training', 'Checkout Training')
    },
    scoring: {
      title: L('T20-Blöcke werfen', 'Throw T20 scoring blocks'),
      text: L(
        '25 Darts am Stück auf Triple 20. Zähle Treffer und Gesamtscore, Ziel: mindestens 3 Treffer pro Block (12%), dann steigern.',
        'Throw 25 darts straight at Treble 20. Track hits and total score. Target: at least 3 hits per block (12%), then push higher.'
      ),
      training: 't20',
      trainingLabel: L('25 Darts auf T20', '25 Darts at T20')
    },
    t20: {
      title: L('Triple-Wechsel-Drill', 'Treble Switch Drill'),
      text: L(
        'Shanghai auf die hohen Zahlen: 20 → 19 → 18 im Rhythmus. Wer beim ersten Dart das Triple 20 verdeckt, wechselt sauber auf T19 statt in die 5/1 zu drücken. Ziel: mehr 140+ Aufnahmen.',
        'Shanghai on the high beds: 20 → 19 → 18 in rhythm. If your first dart blocks T20, switch cleanly to T19 instead of drifting into 5 or 1. Target: more 140+ visits.'
      ),
      training: 'shanghai',
      trainingLabel: 'Shanghai'
    },
    first9: {
      title: L('Kurz-Warmup vor jedem Match', 'Quick warm-up before every match'),
      text: L(
        'Vor dem ersten Leg 1x "Around the Clock" werfen (1 bis 20 + Bull). Danach sind Griff und Release da und die ersten 9 Darts sitzen.',
        'Throw one quick Around the Clock (1–20 + Bull) before your first leg. Your grip and release will be dialed in from the first visit.'
      ),
      training: 'atc',
      trainingLabel: 'Around the Clock'
    },
    finishPress: {
      title: L("Druck-Abschluss mit Bob's 27", "Finishing pressure with Bob's 27"),
      text: L(
        "Bob's 27 bestraft Fehlwürfe sofort: 3 Darts pro Doppel, kein Treffer zieht Punkte ab. Perfekt gegen das Zittern am letzten Dart.",
        "Bob's 27 punishes misses immediately: 3 darts per double, a miss deducts points. Ideal for curing match-dart nerves."
      ),
      training: 'bob27',
      trainingLabel: "Bob's 27"
    }
  };
}

export function tipsFor(analysis, max = 3) {
  const CATALOG = getCatalog();
  const FALLBACK_ORDER = ['doubles', 'checkout', 'scoring', 't20', 'finishPress', 'first9'];
  const tips = [];
  const usedKeys = new Set();
  const usedTrainings = new Set();
  for (const w of analysis.weaknesses) {
    if (tips.length >= max) break;
    if (usedKeys.has(w.key)) continue;
    let c = CATALOG[w.key];
    // Dedup nach Trainings-Ziel: wenn das Training schon vorgeschlagen ist, naechsten passenden Ersatz nehmen
    if (c && usedTrainings.has(c.training)) {
      const altKey = FALLBACK_ORDER.find(k => !usedKeys.has(k) && !usedTrainings.has(CATALOG[k].training));
      c = altKey ? CATALOG[altKey] : null;
    }
    if (!c) continue;
    usedKeys.add(w.key);
    usedTrainings.add(c.training);
    tips.push({
      rank: tips.length + 1,
      key: w.key,
      weakness: w.title,
      title: c.title,
      text: c.text,
      training: c.training,
      trainingLabel: c.trainingLabel
    });
  }
  return tips;
}
