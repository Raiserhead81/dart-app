// GENERATED aus src/ — nicht hier editieren. Quelle: ../src/ (npm run sync)
// KAY 17.12.: Trefferquoten pro Zahl - NUR Fakten aus den erfassten Darts.
//  - je Zahl 1..20 + Bull: wie viele Darts landeten dort (Single/Double/Triple), Anteil an
//    allen Darts, Treffer je 3 Darts, Triple-Anteil
//  - Streuung um 20 und 19 (Nachbarfelder 5|20|1 und 7|19|3)
//  - Doppel: hier ist das Ziel bekannt (Rest 40 -> D20, Rest 50 -> Bull), also echte Quote je Doppel
// Eingabe: Wuerfe {k,n,c, r?} (r = Rest vor dem Dart, nur bei Darts aufs Doppel). k:'sum' wird ignoriert.

const r1 = (x) => Math.round(x * 10) / 10;

export function computeHitStats(throws) {
  const list = (throws || []).filter(t => t && t.k && t.k !== 'sum');
  const N = list.length;
  const nums = {};
  for (let i = 1; i <= 20; i++) nums[i] = { n: i, s: 0, d: 0, t: 0, total: 0 };
  let outer = 0, bull = 0, miss = 0;
  for (const t of list) {
    if (t.k === 'miss') { miss++; continue; }
    if (t.k === 'outer') { outer++; continue; }
    if (t.k === 'bull') { bull++; continue; }
    const e = nums[t.n];
    if (!e) continue;
    if (t.k === 'triple') e.t++; else if (t.k === 'double') e.d++; else e.s++;
    e.total++;
  }
  const rows = Object.values(nums).map(e => ({
    ...e,
    pct: N ? r1(e.total / N * 100) : 0,
    per3: N ? Math.round(e.total / N * 3 * 100) / 100 : 0,
    triplePct: e.total ? r1(e.t / e.total * 100) : null
  }));
  const zone = (center, left, right) => {
    const z = [left, center, right].map(n => ({ n, total: nums[n].total }));
    const sum = z.reduce((a, x) => a + x.total, 0);
    return { center, sum, parts: z.map(x => ({ ...x, pct: sum ? r1(x.total / sum * 100) : 0 })), triples: nums[center].t };
  };
  // Doppel mit bekanntem Ziel
  const dbl = {};
  for (const t of list) {
    if (t.r == null) continue;
    const key = t.r === 50 ? 'Bull' : 'D' + (t.r / 2);
    if (!dbl[key]) dbl[key] = { target: key, val: t.r === 50 ? 25 : t.r / 2, att: 0, hit: 0 };
    dbl[key].att++;
    const hit = t.r === 50 ? t.k === 'bull' : (t.k === 'double' && t.n === t.r / 2);
    if (hit) dbl[key].hit++;
  }
  const doubles = Object.values(dbl).map(x => ({ ...x, pct: x.att ? r1(x.hit / x.att * 100) : null }))
    .sort((a, b) => b.att - a.att || b.val - a.val);
  const dAtt = doubles.reduce((a, x) => a + x.att, 0), dHit = doubles.reduce((a, x) => a + x.hit, 0);
  return {
    darts: N,
    rows: rows.sort((a, b) => b.total - a.total || b.n - a.n),
    outer, bull, miss,
    bullPct: N ? r1((outer + bull) / N * 100) : 0,
    missPct: N ? r1(miss / N * 100) : 0,
    zone20: zone(20, 5, 1),
    zone19: zone(19, 7, 3),
    doubles,
    doublesTotal: { att: dAtt, hit: dHit, pct: dAtt ? r1(dHit / dAtt * 100) : null }
  };
}

// Aus gespeicherten Spielen die Wuerfe eines Spielers
export function throwsOf(games, player) {
  const out = [];
  for (const g of games || []) for (const t of g.boardThrows || []) if (t.p === player) out.push(t);
  return out;
}
