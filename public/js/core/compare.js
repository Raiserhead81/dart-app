// GENERATED aus src/ — nicht hier editieren. Quelle: ../src/ (npm run sync)
// Direktvergleich (pure): Alias-Erkennung, Multi-Alias-Aggregation, Head-to-Head-Detail
// und Vergleichs-Zeilen mit Balken-Anteilen. Genutzt von Client (Privat + Store) und API.

import { emptyStats, mergeStats, finalizeStats, statsFromResult } from './stats.js';
import { KIND_TRIPLE } from './segments.js';

const GENERIC_RE = /^(spieler|player|gast|guest)(\s*\d+)?$/i;

export function normName(s) {
  return String(s || '').trim().toLowerCase();
}

export function isGenericName(name) {
  const t = String(name || '').trim();
  return !t || GENERIC_RE.test(t);
}

// Gemeinsame Spiele, die bei zwei Ownern gesynct wurden, tragen oft ":<userId>" am Ende.
export function canonicalGameId(g) {
  if (!g) return '';
  if (g.id) return String(g.id).replace(/:\d+$/, '');
  const ps = (g.results || []).map(r => normName(r.player)).sort().join(',');
  return `${g.date || ''}|${g.kind || ''}|${ps}`;
}

export function toAliasSet(names) {
  const arr = Array.isArray(names) ? names : [names];
  return new Set(arr.map(normName).filter(Boolean));
}

// Erkennt alle Namen eines Account-Besitzers aus seinen eigenen gesyncten Spielen
// (z.B. Account "Raiserhead" + lokales Solo-Profil "Kay"), ohne Freundesnamen einzusammeln.
export function accountAliases(ownerGames, accountName, excludeNames = []) {
  const excluded = toAliasSet(excludeNames);
  const out = [];
  const seen = new Set();
  const add = (n) => {
    const k = normName(n);
    if (!k || seen.has(k)) return;
    seen.add(k);
    out.push(String(n).trim());
  };
  if (accountName) add(accountName);
  for (const g of ownerGames || []) {
    if (g.kind !== 'x01') continue;
    const rs = g.results || [];
    if (rs.length !== 1) continue;
    const p = rs[0]?.player;
    if (!p || isGenericName(p)) continue;
    if (excluded.has(normName(p))) continue;
    add(p);
  }
  return out;
}

function round1(x) { return Math.round(x * 10) / 10; }

function dedupGames(games) {
  const map = new Map();
  for (const g of games || []) {
    if (!g) continue;
    const key = canonicalGameId(g);
    if (!map.has(key)) map.set(key, g);
  }
  return [...map.values()];
}

// Aggregiert alle X01-Spiele für einen Spieler (oder Alias-Liste) inkl. 7-Tage-Form und Siegen.
export function computeMultiStats(games, playerNames, opts = {}) {
  const aliases = toAliasSet(playerNames);
  const now = opts.now ?? Date.now();
  const since7d = now - 7 * 864e5;
  const total = emptyStats();
  total.wins = 0;
  total.avg7d = null;
  let f9p = 0, f9d = 0;
  let p7 = 0, d7 = 0;

  for (const g of dedupGames(games)) {
    if (g.kind !== 'x01') continue;
    const r = (g.results || []).find(x => aliases.has(normName(x.player)));
    if (!r) continue;
    mergeStats(total, statsFromResult(r, g));
    if (r.won) total.wins++;
    if (r.first9) { f9p += r.first9.points || 0; f9d += r.first9.darts || 0; }
    const ts = g.date ? new Date(g.date).getTime() : 0;
    if (ts >= since7d && ts <= now + 864e5) {
      p7 += r.points || 0;
      d7 += r.darts || 0;
    }
    for (const t of g.boardThrows || []) {
      if (!aliases.has(normName(t.p))) continue;
      if (t.k === 'sum') continue;
      total.board[t.c] = (total.board[t.c] || 0) + 1;
      if (t.k === KIND_TRIPLE && t.n === 20) total.t20.hits++;
      if (t.n === 20 || (t.k === KIND_TRIPLE && t.n === 20)) total.t20.darts++;
    }
  }
  total.first9 = f9d > 0 ? round1(f9p / f9d * 3) : null;
  total.avg7d = d7 > 0 ? round1(p7 / d7 * 3) : null;
  return finalizeStats(total);
}

// Kompaktes Snapshot-Objekt für API-Transport (ohne große Board-Heatmaps).
export function compactStats(s) {
  return {
    games: s.games || 0,
    wins: s.wins || 0,
    darts: s.darts || 0,
    points: s.points || 0,
    avg3: s.avg3 ?? null,
    avg7d: s.avg7d ?? null,
    first9: s.first9 ?? null,
    doubles: { hits: s.doubles?.hits || 0, attempts: s.doubles?.attempts || 0, pct: s.doubles?.pct ?? null },
    checkout: { hits: s.checkout?.hits || 0, attempts: s.checkout?.attempts || 0, pct: s.checkout?.pct ?? null },
    counts: { c100: s.counts?.c100 || 0, c140: s.counts?.c140 || 0, c180: s.counts?.c180 || 0 },
    legsWon: s.legsWon || 0,
    legsPlayed: s.legsPlayed || 0,
    dartsPerLeg: s.dartsPerLeg ?? null,
    bestVisit: s.bestVisit || 0
  };
}

// Detaillierter Head-to-Head zwischen zwei Spielern (oder Alias-Listen) über alle deduplizierten Spiele.
export function computeHeadToHead(games, aliasesA, aliasesB, opts = {}) {
  const setA = toAliasSet(aliasesA);
  const setB = toAliasSet(aliasesB);
  const shared = [];
  let winsA = 0, winsB = 0, legsA = 0, legsB = 0;
  const matches = [];

  for (const g of dedupGames(games)) {
    if (g.kind !== 'x01') continue;
    const rs = g.results || [];
    const idxA = rs.findIndex(r => setA.has(normName(r.player)));
    if (idxA < 0) continue;
    const idxB = rs.findIndex((r, i) => i !== idxA && setB.has(normName(r.player)));
    if (idxB < 0) continue;
    const ra = rs[idxA], rb = rs[idxB];
    if (!(ra.legsWon || rb.legsWon || ra.won || rb.won)) continue; // weder Leg noch Match beendet: kein Duell
    shared.push(g);
    if (ra.won && !rb.won) winsA++;
    else if (rb.won && !ra.won) winsB++;
    legsA += ra.legsWon || 0;
    legsB += rb.legsWon || 0;
    const avgA = ra.darts > 0 ? round1((ra.points || 0) / ra.darts * 3) : null;
    const avgB = rb.darts > 0 ? round1((rb.points || 0) / rb.darts * 3) : null;
    const entry = {
      id: canonicalGameId(g),
      date: g.date || null,
      label: g.label || '501',
      legsA: ra.legsWon || 0,
      legsB: rb.legsWon || 0,
      avgA,
      avgB,
      dartsA: ra.darts || 0,
      dartsB: rb.darts || 0,
      wonA: !!ra.won,
      wonB: !!rb.won
    };
    if (opts.includeRaw) entry.game = g;
    matches.push(entry);
  }

  matches.sort((x, y) => String(y.date || '').localeCompare(String(x.date || '')));

  return {
    games: shared.length,
    winsA,
    winsB,
    legsA,
    legsB,
    statsA: compactStats(computeMultiStats(shared, [...setA], opts)),
    statsB: compactStats(computeMultiStats(shared, [...setB], opts)),
    matches: matches.slice(0, opts.maxMatches ?? 15)
  };
}

// Balken-Anteile (0..100) für visuelles Gegenüber: größer = besser (bei invert umgekehrt).
function barShares(a, b, invert) {
  if (a == null && b == null) return [0, 0];
  if (a == null) return [0, 100];
  if (b == null) return [100, 0];
  if (a === 0 && b === 0) return [0, 0];
  if (invert) {
    const ia = a > 0 ? 1 / a : 0;
    const ib = b > 0 ? 1 / b : 0;
    const mx = Math.max(ia, ib) || 1;
    return [Math.round(ia / mx * 100), Math.round(ib / mx * 100)];
  }
  const mx = Math.max(a, b) || 1;
  return [Math.round(a / mx * 100), Math.round(b / mx * 100)];
}

// Baut alle Vergleichs-Zeilen + Kategorie-Stand (wer in wie vielen sportlichen Kategorien führt).
export function buildComparisonRows(a, b) {
  const sa = a || emptyStats();
  const sb = b || emptyStats();
  const defs = [
    { key: 'avg3',        de: '3-Dart-Ø',       en: '3-Dart Avg',   a: sa.avg3,          b: sb.avg3,          unit: 'dec', invert: false, score: true },
    { key: 'avg7d',       de: 'Form (7 Tage)',  en: '7-Day Form',   a: sa.avg7d ?? null, b: sb.avg7d ?? null, unit: 'dec', invert: false, score: true, optional: true },
    { key: 'first9',      de: 'First 9',        en: 'First 9',      a: sa.first9,        b: sb.first9,        unit: 'dec', invert: false, score: true },
    { key: 'doubles',     de: 'Doppel-Quote',   en: 'Doubles %',    a: sa.doubles?.pct,  b: sb.doubles?.pct,  unit: 'pct', invert: false, score: true },
    { key: 'checkout',    de: 'Checkout-Quote', en: 'Checkout %',   a: sa.checkout?.pct, b: sb.checkout?.pct, unit: 'pct', invert: false, score: true },
    { key: 'bestVisit',   de: 'Beste Aufnahme', en: 'Best Visit',   a: sa.bestVisit || null, b: sb.bestVisit || null, unit: 'int', invert: false, score: true },
    { key: 'dartsPerLeg', de: 'Darts pro Leg',  en: 'Darts / Leg',  a: sa.dartsPerLeg,   b: sb.dartsPerLeg,   unit: 'dec', invert: true,  score: true },
    { key: 'c180',        de: '180er',          en: '180s',         a: sa.counts?.c180 ?? 0, b: sb.counts?.c180 ?? 0, unit: 'int', invert: false, score: true },
    { key: 'c140',        de: '140+',           en: '140+',         a: sa.counts?.c140 ?? 0, b: sb.counts?.c140 ?? 0, unit: 'int', invert: false, score: true },
    { key: 'c100',        de: '100+',           en: '100+',         a: sa.counts?.c100 ?? 0, b: sb.counts?.c100 ?? 0, unit: 'int', invert: false, score: true },
    { key: 'legsWon',     de: 'Gewonnene Legs', en: 'Legs Won',     a: sa.legsWon ?? 0,  b: sb.legsWon ?? 0,  unit: 'int', invert: false, score: true },
    { key: 'games',       de: 'Spiele',         en: 'Matches',      a: sa.games ?? 0,    b: sb.games ?? 0,    unit: 'int', invert: false, score: false }
  ];

  let scoreA = 0, scoreB = 0, scoredTotal = 0;
  const rows = [];

  for (const d of defs) {
    const na = d.a ?? null;
    const nb = d.b ?? null;
    if (d.optional && na == null && nb == null) continue;
    let better = null;
    if (na != null && nb != null) {
      if (na === nb) better = 'tie';
      else if (d.invert) better = na < nb ? 'a' : 'b';
      else better = na > nb ? 'a' : 'b';
    }
    if (d.score && na != null && nb != null) {
      scoredTotal++;
      if (better === 'a') scoreA++;
      else if (better === 'b') scoreB++;
    }
    const diff = (na != null && nb != null) ? round1(na - nb) : null;
    const [shareA, shareB] = barShares(na, nb, d.invert);
    rows.push({
      key: d.key, de: d.de, en: d.en,
      numA: na, numB: nb, unit: d.unit, invert: d.invert,
      better, diff, shareA, shareB
    });
  }
  return { rows, scoreA, scoreB, scoredTotal };
}
