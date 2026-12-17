// GENERATED aus src/ — nicht hier editieren. Quelle: ../src/ (npm run sync)
// KAY 17.12.: Match-Statistik nach Profi-Standard (PDC-TV-Tafel / Dartsorakel / DartConnect).
// Reine Funktionen, keine DOM-Abhaengigkeit.
//  - 3-Dart-Average = Punkte / Darts * 3 (Bust-Darts zaehlen mit 0 Punkten)
//  - First 9        = Punkte der ersten 3 Aufnahmen je Leg / Darts * 3
//  - Doppel-Quote   = Treffer / Darts aufs Doppel (Dart zaehlt, wenn der Rest VOR dem Dart
//                     mit einem Dart finishbar war: 2..40 gerade oder 50) -> coHits/coAtt/coPct
//  - Checkout-Quote = verwandelte Aufnahmen / Aufnahmen mit Doppel-Chance -> cvHits/cvAtt/cvPct
//                     (gleiche Definition wie in der Gesamtstatistik, KAY 17.12.)
//  - Score-Baender exklusiv: 180 | 140-179 | 100-139 | 60-99
//  - Hold = Leg mit eigenem Anwurf gewonnen, Break = gegen den Anwurf gewonnen
//  - Abend: ueber Punkte/Darts gewichtet, NIE Mittel der Match-Averages

const r1 = (x) => Math.round(x * 10) / 10;

function emptyLine(name) {
  return {
    name, points: 0, darts: 0, f9p: 0, f9d: 0,
    c180: 0, c140: 0, c100: 0, c60: 0,
    hiScore: 0, hiCO: 0, tonCO: 0,
    coHits: 0, coAtt: 0, cvHits: 0, cvAtt: 0,
    legsWon: 0, holds: 0, breaks: 0, legsStarted: 0,
    bestLeg: null, wonDarts: 0
  };
}

function finishLine(l) {
  return {
    ...l,
    avg3: l.darts ? r1(l.points / l.darts * 3) : null,
    first9: l.f9d ? r1(l.f9p / l.f9d * 3) : null,
    coPct: l.coAtt ? Math.round(l.coHits / l.coAtt * 1000) / 10 : null,
    cvPct: l.cvAtt ? Math.round(l.cvHits / l.cvAtt * 1000) / 10 : null,
    dartsPerLeg: l.legsWon ? r1(l.wonDarts / l.legsWon) : null
  };
}

// legFilter(legEvent | {legNo}) -> bool, z.B. nur ein Satz
export function computeMatchStats(state, { legFilter = null } = {}) {
  const n = state.players.length;
  const lines = state.players.map(p => emptyLine(p.name));
  const evByLeg = new Map((state.legEvents || []).map(e => [e.legNo, e]));
  const inLeg = (legNo) => {
    if (!legFilter) return true;
    const ev = evByLeg.get(legNo) || { legNo, set: null };
    return legFilter(ev);
  };
  const perLegVisits = new Map(); // `${leg}:${p}` -> [visits]
  for (const v of state.visits || []) {
    if (!inLeg(v.leg)) continue;
    const l = lines[v.p];
    if (!l) continue;
    const pts = v.points > 0 ? v.points : 0;
    l.points += pts;
    l.darts += v.darts || 0;
    if (pts >= 180) l.c180++;
    else if (pts >= 140) l.c140++;
    else if (pts >= 100) l.c100++;
    else if (pts >= 60) l.c60++;
    if (pts > l.hiScore) l.hiScore = pts;
    l.coAtt += v.atDouble || 0;
    if (v.atDouble > 0) { l.cvAtt++; if (v.hit) l.cvHits++; }
    if (v.hit) {
      l.coHits++;
      if (pts > l.hiCO) l.hiCO = pts;
      if (pts >= 100) l.tonCO++;
    }
    const k = v.leg + ':' + v.p;
    if (!perLegVisits.has(k)) perLegVisits.set(k, []);
    perLegVisits.get(k).push(v);
  }
  for (const [k, list] of perLegVisits) {
    const p = +k.split(':')[1];
    for (const v of list.slice(0, 3)) { lines[p].f9p += v.points > 0 ? v.points : 0; lines[p].f9d += v.darts || 0; }
  }
  const legs = [];
  for (const e of state.legEvents || []) {
    if (!inLeg(e.legNo)) continue;
    const w = lines[e.winner];
    if (w) {
      w.legsWon++;
      w.wonDarts += e.darts || 0;
      if (w.bestLeg == null || e.darts < w.bestLeg) w.bestLeg = e.darts;
      if (e.starter === e.winner) w.holds++; else w.breaks++;
    }
    if (lines[e.starter]) lines[e.starter].legsStarted++;
    const avg = [], dbl = [];
    for (let p = 0; p < n; p++) {
      const vs = perLegVisits.get(e.legNo + ':' + p) || [];
      const pts = vs.reduce((a, v) => a + (v.points > 0 ? v.points : 0), 0);
      const d = vs.reduce((a, v) => a + (v.darts || 0), 0);
      avg.push(d ? r1(pts / d * 3) : null);
      dbl.push(vs.reduce((a, v) => a + (v.atDouble || 0), 0));
    }
    const wv = (perLegVisits.get(e.legNo + ':' + e.winner) || []).find(v => v.hit);
    legs.push({
      legNo: e.legNo, set: e.set ?? null, starter: e.starter, winner: e.winner,
      darts: e.darts, checkout: wv ? wv.points : null, checkoutCodes: wv ? (wv.codes || []) : [],
      avg, dbl
    });
  }
  return { players: lines.map(finishLine), legs };
}

// Bester Wert je Zeile: welcher Spieler-Index (oder -1 bei Gleichstand/keine Daten)
export function bestIndex(values, lowerIsBetter = false) {
  let best = -1, bv = null, tie = false;
  values.forEach((v, i) => {
    if (v == null || Number.isNaN(v)) return;
    if (bv == null || (lowerIsBetter ? v < bv : v > bv)) { bv = v; best = i; tie = false; }
    else if (v === bv) tie = true;
  });
  return tie ? -1 : best;
}

// Abend: alle X01-Spiele eines Kalendertags mit genau denselben Spielern
export function sameEvening(games, ref) {
  if (!ref) return [];
  const day = (d) => { const x = new Date(d); return x.getFullYear() + '-' + x.getMonth() + '-' + x.getDate(); };
  const key = (g) => [...(g.players || [])].sort().join('|');
  const refDay = day(ref.date), refKey = key(ref);
  return (games || []).filter(g => g.kind === 'x01' && g.date && day(g.date) === refDay && key(g) === refKey)
    .sort((a, b) => String(a.date).localeCompare(String(b.date)));
}

export function eveningStats(games, names) {
  const per = names.map(name => ({ name, matches: 0, wins: 0, legsWon: 0, points: 0, darts: 0, coHits: 0, coAtt: 0, cvHits: 0, cvAtt: 0, c180: 0, c140: 0, c100: 0, hiScore: 0, hiCO: null, bestLeg: null, avgs: [] }));
  for (const g of games) {
    for (const r of g.results || []) {
      const a = per.find(x => x.name === r.player);
      if (!a) continue;
      a.matches++;
      if (r.won) a.wins++;
      const lw = Array.isArray(r.legs) ? r.legs.filter(x => x.won).length : (r.legsWon || 0);
      a.legsWon += lw;
      a.points += r.points || 0;
      a.darts += r.darts || 0;
      // Doppel-Quote je Dart, Checkout-Quote je Aufnahme (Alt-Daten ohne coDarts: doubles)
      a.coHits += r.coHitsDarts ?? r.doubles?.hits ?? 0;
      a.coAtt += r.coDarts ?? r.doubles?.attempts ?? 0;
      a.cvHits += r.checkouts?.hits || 0;
      a.cvAtt += r.checkouts?.attempts || 0;
      a.c180 += r.counts?.c180 || 0;
      a.c140 += r.counts?.c140 || 0;
      a.c100 += r.counts?.c100 || 0;
      a.hiScore = Math.max(a.hiScore, r.bestVisit || 0);
      if (r.hiCO != null) a.hiCO = Math.max(a.hiCO || 0, r.hiCO);
      if (r.bestLeg != null && (a.bestLeg == null || r.bestLeg < a.bestLeg)) a.bestLeg = r.bestLeg;
      a.avgs.push(r.avg3 ?? null);
    }
  }
  return per.map(a => ({
    ...a,
    avg3: a.darts ? r1(a.points / a.darts * 3) : null,
    coPct: a.coAtt ? Math.round(a.coHits / a.coAtt * 1000) / 10 : null,
    cvPct: a.cvAtt ? Math.round(a.cvHits / a.cvAtt * 1000) / 10 : null
  }));
}
