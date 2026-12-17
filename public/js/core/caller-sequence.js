// GENERATED aus src/ — nicht hier editieren. Quelle: ../src/ (npm run sync)
// Caller-Sequenz (pure): Visit-Ansage als Liste { clipId, gapBeforeMs }.
// KAY 02.12.: keine Rest-/You-require-/Checkout-/Summen-Ansagen mehr im Visit,
// nur Moment-Clips (gapBeforeMs 0); Zahlen pro Dart macht callDart in caller-voice.js.
// Kays Timing-Konstanten bleiben exportiert (Tests importieren sie).
// End-Momente: "Game Shot!" → 200ms → Applaus; Match: + "Game, set and match!" + laengerer Applaus.

export const GAP_DART = 220;
export const GAP_AFTER_DARTS = 400;
export const GAP_CHECKOUT = 350;
export const GAP_APPLAUSE = 200;

// visit: { labels: ['t20','t20','s20'], rest, bust, visit180, noin, points }
// KAY 09.12.: Beim Bust KEIN 'BUST!' mehr. Echte Caller sagen hier 'No score' — wir
// drehen 5 Varianten durch und haengen den Rest dran: 'No score! You stay on' + '<rest>'.
export const BUST_VARIANTS = 5;
export const BUST_PHRASES = {
  en: ['No score!', 'Ooh, nothing! No score!', 'All for nothing!', 'Unlucky! No score!', 'Zilch! No score!'],
  de: ['Kein Punkt!', 'Ooh, nichts! Kein Punkt!', 'Alles umsonst!', 'Pech gehabt! Kein Punkt!', 'Null! Kein Punkt!']
};
export const BUST_LEAD = { en: 'You stay on', de: 'Du bleibst auf' };

// STORE (KAY 10.12.): Neidische Sprueche bei niedriger Aufnahme — "beleidigen ohne zu
// beleidigen": kein Mensch, keine Gruppe, nur der Wurf. 'ph-mock-N'.
export const MOCK_PHRASES = {
  en: ['Three darts, barely a scratch!', 'The board remains unimpressed!', 'Was that a warm-up throw?', 'More air than points!', 'Well... that happened!'],
  de: ['Drei Pfeile, kaum ein Kratzer!', 'Die Scheibe bleibt unbeeindruckt!', 'War das ein Warmwurf?', 'Mehr Luft als Punkte!', 'Ja... das ist passiert!']
};

// KAY 02.12.: NUR Momente. Spezial: 1+5+20 (egal welche Reihenfolge) = "GAAAY!!",
// Summe 1..9 = Trash-Talk (Beleidigung), 3xT20 = 180.
// opts.fun === false (Store): kein GAY, Trash-Talk = Mock-Phrasen.
export function visitSequence(visit, opts = {}) {
  const fun = opts.fun !== false;
  const { labels = [], bust = false, visit180 = false, noin = false, points = null, rest = null } = visit;
  const seq = [];
  // KAY: Die MOMENTE gewinnen — 1+5+20 = GAAAY und 3xT20 = 180 IMMER, auch beim Bust.
  // Double-In ohne Start-Doppel: KLARE Ansage statt lapidarem 'No score'.
  if (fun && isGayVisit(labels)) {
    seq.push({ clipId: 'ph-gay', gapBeforeMs: 0 });
  } else if (fun && isGayFriendsVisit(labels)) {
    // KAY 11.11.: T20 + 5 + 1 (Reihenfolge egal) = "GAAAY WITH FRIENDS!!"
    seq.push({ clipId: 'ph-gay-friends', gapBeforeMs: 0 });
  } else if (noin) {
    seq.push({ clipId: 'ph-din2', gapBeforeMs: 0 });
  } else if (visit180) {
    seq.push({ clipId: 'ph-180', gapBeforeMs: 0 });
  } else if (bust) {
    const v = (Math.abs(rest | 0) * 7 + labels.length * 3) % BUST_VARIANTS + 1;
    seq.push({ clipId: 'ph-ns-' + v, gapBeforeMs: 0 });
    // Rest als Zahl dahinter (2..180 hat einen Summen-Clip, groessere Reste sind im X01 selten)
    if (Number.isFinite(rest) && rest >= 2 && rest <= 180) {
      seq.push({ clipId: 'sc-' + rest, gapBeforeMs: 280 });
    }
  } else if (points != null && points >= 1 && points <= 9 && !(Number.isFinite(rest) && rest < 50)) {
    // KAY 17.12.: Unter 50 Rest wird bewusst klein gestellt (Doppel-Vorbereitung) -> KEIN Spruch, nur die Zahl.
    seq.push({ clipId: (fun ? 'ph-low-' : 'ph-mock-') + (((points - 1) % 5) + 1), gapBeforeMs: 0 });
  } else if (points != null && points >= 100 && points <= 179) {
    // KAY 17.12.: ab 100 mit Emotion (euphorische Brian-Clips visit-100..179, Fallback sc-N)
    seq.push({ clipId: 'visit-' + points, gapBeforeMs: 0 });
  } else if (points != null && points >= 0) {
    // KAY 04.12.: Summen-Ansage am Visit-Ende statt pro Dart.
    seq.push({ clipId: 'sc-' + points, gapBeforeMs: 0 });
  }
  return seq;
}

// KAY: 1, 5 UND 20 im selben Visit (Reihenfolge egal) => "GAAAY!!" statt Summe
export function isGayVisit(labels = []) {
  return [...labels].slice(0, 3).sort().join(',') === 's1,s20,s5';
}

// KAY 11.11.: TRIPLE 20 + 5 + 1 im selben Visit => "GAAAY WITH FRIENDS!!"
export function isGayFriendsVisit(labels = []) {
  return [...labels].slice(0, 3).sort().join(',') === 's1,s5,t20';
}

// End-Moment: Game Shot + Applaus, Match: + "Game, set and match" + laengerer Applaus.
// KAY 11.12.: Legstand-Ansage (ph-leg-a-b) WEG — nach dem Leg nur "Game Shot!" + Applaus.
export function endSequence({ matchOver = false, legsWonMe = 1, legsWonOpp = 0, applause = true } = {}) {
  const seq = [{ clipId: 'ph-gameshot-high', gapBeforeMs: 0 }];
  if (matchOver) {
    seq.push({ clipId: 'ph-match', gapBeforeMs: 150 });
    if (applause) {
      seq.push({ clipId: 'applause', gapBeforeMs: GAP_APPLAUSE, volume: 0.4, playMs: 5000 });
    }
  } else {
    void legsWonMe; void legsWonOpp; // Legstand wird nicht mehr angesagt
    // KAY 17.12.: nach einem Leg nur kurzes Klatschen (1,6 s) - der lange Applaus nervte, bleibt fuers Match
    if (applause) seq.push({ clipId: 'clap', gapBeforeMs: GAP_APPLAUSE, volume: 0.4 });
  }
  return seq;
}
