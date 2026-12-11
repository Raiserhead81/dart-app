// GENERATED aus src/ — nicht hier editieren. Quelle: ../src/ (npm run sync)
// Regelbasierte Staerken/Schwaechen-Analyse mit Ranking und konkreten Trainings-Zuordnungen.
import { L, fmtDec } from './i18n.js';

export function analysePlayer(stats) {
  const out = { strengths: [], weaknesses: [], dataQuality: { darts: stats.darts, enough: stats.darts >= 60 } };

  // --- Regeln mit Schwere (hoeher = dringender) bzw. Staerken-Punkten ---
  // Doppel-Quote (Ziel: 30%+)
  if (stats.doubles.attempts >= 6 && stats.doubles.pct != null) {
    const p = stats.doubles.pct;
    if (p < 20) out.weaknesses.push(id('doubles',
      L(`Doppel-Quote ${p}%`, `Double rate ${p}%`),
      L(`Nur ${stats.doubles.hits} von ${stats.doubles.attempts} Doppel-Darts trafen. Ziel sind 30%, hier liegen die meisten verlorenen Legs.`,
        `Only ${stats.doubles.hits} of ${stats.doubles.attempts} darts at double hit. Target is 30%, this is where most legs are lost.`),
      p < 12 ? 10 : 7));
    else if (p < 30) out.weaknesses.push(id('doubles',
      L(`Doppel-Quote ${p}%`, `Double rate ${p}%`),
      L(`Unter dem Ziel von 30%. Mit stabileren Doubles drehst du enge Legs.`,
        `Below the 30% target. Sharper doubles turn close legs your way.`),
      5));
    else if (p >= 40) out.strengths.push(id('doubles',
      L(`Doppel-Quote ${p}%`, `Double rate ${p}%`),
      L(`Starke Abschlussquote (${stats.doubles.hits}/${stats.doubles.attempts}), Legs werden konvertiert.`,
        `Strong finishing rate (${stats.doubles.hits}/${stats.doubles.attempts}), legs get closed out cleanly.`),
      8));
  }

  // Checkout-Quote (Ziel: 35%+)
  if (stats.checkout.attempts >= 5 && stats.checkout.pct != null) {
    const p = stats.checkout.pct;
    if (p < 25) out.weaknesses.push(id('checkout',
      L(`Checkout nur ${p}%`, `Checkout only ${p}%`),
      L(`${stats.checkout.hits} von ${stats.checkout.attempts} Checkout-Aufnahmen verwandelt. Routen kennen und Bull/D20-Training bringt hier am meisten.`,
        `${stats.checkout.hits} of ${stats.checkout.attempts} checkout visits converted. Knowing routes and drilling Bull/D20 pays off fastest.`),
      8));
    else if (p >= 45) out.strengths.push(id('checkout',
      L(`Checkout ${p}%`, `Checkout ${p}%`),
      L(`Konstant im Finish (${stats.checkout.hits}/${stats.checkout.attempts}).`,
        `Consistent under pressure (${stats.checkout.hits}/${stats.checkout.attempts}).`),
      7));
  }

  // E1: Checkout-Schwaeche nach Rest-Bereich (ab 5 Versuchen im Bereich)
  const rg = stats.ranges || {};
  const rgZiele = [
    ['2-40', 40, L('Ein-Dart-Finishes (2-40)', 'single-dart finishes (2-40)')],
    ['41-80', 30, L('2-Dart-Finishes (41-80)', '2-dart finishes (41-80)')],
    ['81-120', 20, L('mittleren Checkouts (81-120)', 'mid-range checkouts (81-120)')],
    ['121-170', 12, L('High-Finishes (121-170)', 'high finishes (121-170)')]
  ];
  for (const [k, ziel, name] of rgZiele) {
    const d = rg[k];
    if (!d || d.a < 5) continue;
    const p = Math.round(d.h / d.a * 100);
    if (p < ziel * 0.5) out.weaknesses.push(id('checkout',
      L(`Finish-Schwäche bei ${name} (${p}%)`, `Weak finish on ${name} (${p}%)`),
      L(`Nur ${d.h} von ${d.a} Finish-Versuchen bei Resten ${k} verwandelt (Ziel: ${ziel}%). Gezielt Routen für ${name} trainieren.`,
        `Only ${d.h} of ${d.a} checkout attempts from ${k} converted (target: ${ziel}%). Drill routes for ${name}.`),
      k === '2-40' ? 9 : 6));
    else if (p >= ziel) out.strengths.push(id('checkout',
      L(`Stark bei ${name} (${p}%)`, `Strong on ${name} (${p}%)`),
      L(`${d.h}/${d.a} Finish-Versuche bei Resten ${k} verwandelt (Ziel: ${ziel}%).`,
        `${d.h}/${d.a} checkout attempts from ${k} converted (target: ${ziel}%).`),
      5));
  }

  // 3-Dart-Average (Einordnung)
  if (stats.avg3 != null && stats.darts >= 30) {
    const a = stats.avg3;
    if (a < 40) out.weaknesses.push(id('scoring',
      `Average ${num(a)}`,
      L(`Unter 40 bedeutet: lange Legs. Mehr Scoring-Power (T20-Blöcke) kürzt jedes Leg spürbar.`,
        `Under 40 means long legs. Focused T20 scoring blocks will cut your leg length fast.`),
      a < 32 ? 9 : 6));
    else if (a >= 55) out.strengths.push(id('scoring',
      `Average ${num(a)}`,
      L(`Solides Scoring-Niveau, Grundlage für schnelle Legs.`,
        `Solid scoring level, a strong base for quick legs.`),
      7));
  }

  // T20-Trefferquote (Ziel: 12%+)
  if (stats.t20.darts >= 20 && stats.t20.pct != null) {
    const p = stats.t20.pct;
    if (p < 8) out.weaknesses.push(id('t20',
      L(`T20-Quote ${num(p)}%`, `T20 rate ${num(p)}%`),
      L(`Nur ${num(p)}% der Darts auf T20 trafen das Triple. Ziel: 12%+, jedes Prozent sind Punkte pro Leg.`,
        `Only ${num(p)}% of darts aimed at T20 hit the treble. Target: 12%+, every percent adds points per leg.`),
      6));
    else if (p >= 15) out.strengths.push(id('t20',
      L(`T20-Quote ${num(p)}%`, `T20 rate ${num(p)}%`),
      L(`Hohe Triple-Konstanz auf der 20.`,
        `High treble consistency on the 20 bed.`),
      6));
  }

  // 100+ Anteil
  if (stats.visits >= 15) {
    const q = (stats.counts.c100 / stats.visits) * 100;
    if (q < 8) out.weaknesses.push(id('scoring',
      L(`Wenig 100+-Aufnahmen (${Math.round(q)}%)`, `Few 100+ visits (${Math.round(q)}%)`),
      L(`Nur ${stats.counts.c100} Aufnahmen über 100 in ${stats.visits} Visits. Konstantes Triple-Hitting hebt das.`,
        `Only ${stats.counts.c100} visits of 100+ in ${stats.visits} turns. Consistent treble hitting will lift this.`),
      4));
    else if (q >= 22) out.strengths.push(id('scoring',
      L(`${Math.round(q)}% Aufnahmen 100+`, `${Math.round(q)}% visits 100+`),
      L(`Gute Power-Visits.`, `Strong heavy scoring visits.`),
      5));
  }

  // First 9 vs. Gesamt-Average (Start-Konstanz)
  if (stats.first9 != null && stats.avg3 != null && stats.legsPlayed >= 3) {
    const diff = Math.round((stats.avg3 - stats.first9) * 10) / 10;
    if (diff > 5) out.weaknesses.push(id('first9',
      L(`Langsamer Start (First 9 ${num(stats.first9)})`, `Slow start (First 9 ${num(stats.first9)})`),
      L(`Dein Einstieg liegt ${num(diff)} Punkte unter deinem Schnitt. Warmwerden und die ersten 3 Aufnahmen fester spielen.`,
        `Your opening 9 darts sit ${num(diff)} points below your average. Warm up well and commit to the first 3 visits.`),
      4));
    else if (diff < -3) out.strengths.push(id('first9',
      L(`Starker Einstieg (First 9 ${num(stats.first9)})`, `Fast start (First 9 ${num(stats.first9)})`),
      L(`Du startest besser als dein Schnitt, Druck von Anfang an.`,
        `You open stronger than your overall average, pressure right from dart one.`),
      5));
  }

  // Darts pro Leg
  if (stats.dartsPerLeg != null && stats.legsPlayed >= 3) {
    if (stats.dartsPerLeg <= 21) out.strengths.push(id('speed',
      L(`${num(stats.dartsPerLeg)} Darts/Leg`, `${num(stats.dartsPerLeg)} darts/leg`),
      L(`Schnelle Legs unter 22 Darts.`, `Quick legs under 22 darts.`),
      6));
  }

  // 180er
  if (stats.counts.c180 >= 2) out.strengths.push(id('scoring',
    L(`${stats.counts.c180} Maxima (180)`, `${stats.counts.c180} maximums (180)`),
    L(`Regelmäßige 180er, dein Scoring kann tragen.`, `Regular 180s, your scoring power can carry matches.`),
    5));

  out.weaknesses.sort((a, b) => b.severity - a.severity);
  out.strengths.sort((a, b) => b.severity - a.severity);
  return out;
}

function id(key, title, detail, severity) {
  return { key, title, detail, severity };
}

function num(n) { return fmtDec(n); }

// Kopfzeile: groesste Schwache + kurz
export function headlineFinding(analysis) {
  if (!analysis.dataQuality.enough) {
    const need = Math.max(0, 60 - analysis.dataQuality.darts);
    return L(
      `Noch ${need} Darts bis zur ersten belastbaren Auswertung, spiel los.`,
      `${need} more darts until your first reliable analysis, keep throwing.`
    );
  }
  if (analysis.weaknesses.length === 0) {
    return L(
      'Keine nennenswerten Schwächen erkannt, weiter so.',
      'No major weaknesses detected, keep it up.'
    );
  }
  const w = analysis.weaknesses[0];
  return L(`Größte Baustelle: ${w.title}`, `Top priority: ${w.title}`);
}
