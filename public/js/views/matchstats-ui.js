// KAY 17.12.: Endstatistik im TV-Stil (PDC-Match-Stats-Tafel): Spieler gespiegelt links/rechts,
// Kennzahl mittig, besserer Wert hervorgehoben + Verhaeltnis-Balken. Ebenen: Leg (Flash),
// Satz (Zwischen-Tafel), Match (volle Auswertung) und Abend (alle Spiele heute, gleiche Spieler).

import { el, icon } from '/js/util.js';
import { L, fmtDec } from '/js/core/i18n.js';
import { computeMatchStats, bestIndex, sameEvening, eveningStats } from '/js/core/matchstats.js';
import { computeHitStats } from '/js/core/hitstats.js';

const COLORS = ['var(--v-red)', 'var(--ink)', '#d9a441', '#7aa7d6'];
const f1 = (v) => v == null ? '–' : fmtDec(v);
const int = (v) => v == null ? '–' : String(v);

// Zeilen-Definition: [Label, Wert(line), Anzeige(line), niedriger-besser?, gross?]
function matchRows() {
  return [
    { k: 'avg', label: L('Average', 'Average'), val: l => l.avg3, show: l => f1(l.avg3), hero: true },
    { k: 'f9', label: L('First 9 Ø', 'First 9 avg'), val: l => l.first9, show: l => f1(l.first9) },
    { k: 'c180', label: '180', val: l => l.c180, show: l => int(l.c180) },
    { k: 'c140', label: '140+', val: l => l.c140, show: l => int(l.c140) },
    { k: 'c100', label: '100+', val: l => l.c100, show: l => int(l.c100) },
    { k: 'hs', label: L('Höchste Aufnahme', 'Highest score'), val: l => l.hiScore || null, show: l => int(l.hiScore || null) },
    { k: 'hco', label: L('Höchstes Finish', 'Highest checkout'), val: l => l.hiCO || null, show: l => int(l.hiCO || null) },
    { k: 'dq', label: L('Doppel-Quote', 'Doubles %'), val: l => l.coPct, show: l => l.coPct == null ? '–' : fmtDec(l.coPct) + ' %', sub: l => l.coAtt ? `${l.coHits}/${l.coAtt}` : '' },
    { k: 'co', label: L('Checkout', 'Checkout'), val: l => l.cvPct, show: l => l.cvPct == null ? '–' : fmtDec(l.cvPct) + ' %', sub: l => l.cvAtt ? `${l.cvHits}/${l.cvAtt}` : '' },
    { k: 'bl', label: L('Bestes Leg', 'Best leg'), val: l => l.bestLeg, show: l => l.bestLeg == null ? '–' : l.bestLeg + ' D', lower: true },
    { k: 'dpl', label: L('Ø Darts pro Leg', 'Avg darts / leg'), val: l => l.dartsPerLeg, show: l => f1(l.dartsPerLeg), lower: true },
    { k: 'brk', label: L('Breaks', 'Breaks'), val: l => l.breaks, show: l => int(l.breaks) }
  ];
}

// Gespiegelte Tafel (2 Spieler) bzw. Spalten-Tafel (1 oder 3-4 Spieler)
export function statBoard(lines, rows) {
  const n = lines.length;
  if (n === 2) {
    return el('div', { class: 'ms-board' }, ...rows.map(r => {
      const vals = lines.map(r.val);
      const b = r.neutral ? -1 : bestIndex(vals, r.lower); // neutral = reine Fakten ohne besser/schlechter
      const a = Number(vals[0]) || 0, c = Number(vals[1]) || 0;
      // Balken: Anteil links (bei "niedriger besser" umgedreht, damit der Bessere mehr Balken hat)
      let share = a + c > 0 ? a / (a + c) : 0.5;
      if (r.lower && a && c) share = c / (a + c);
      const side = (i) => el('div', { class: 'ms-v ' + (i === 0 ? 'l' : 'r') + (b === i ? ' best' : b >= 0 ? ' worse' : '') },
        el('b', { class: 'num' }, r.show(lines[i])),
        r.sub && r.sub(lines[i]) ? el('small', { class: 'num' }, r.sub(lines[i])) : null);
      return el('div', { class: 'ms-row' + (r.hero ? ' hero' : '') },
        side(0),
        el('div', { class: 'ms-lab' }, r.label),
        side(1),
        el('div', { class: 'ms-bar' + (a + c > 0 ? '' : ' leer') },
          el('i', { class: 'p0', style: `width:${Math.round(share * 1000) / 10}%` }),
          el('i', { class: 'p1', style: `width:${Math.round((1 - share) * 1000) / 10}%` })));
    }));
  }
  // 1 oder 3-4 Spieler: Spalten
  return el('div', { class: 'ms-cols', style: `--n:${n}` },
    el('div', { class: 'ms-ch' }, el('span'), ...lines.map((l, i) => el('span', { class: 'ms-cn', style: `--pc:${COLORS[i]}` }, l.name))),
    ...rows.map(r => {
      const vals = lines.map(r.val);
      const b = n > 1 ? bestIndex(vals, r.lower) : -1;
      return el('div', { class: 'ms-cr' + (r.hero ? ' hero' : '') },
        el('span', { class: 'ms-cl' }, r.label),
        ...lines.map((l, i) => el('span', { class: 'num ms-cv' + (b === i ? ' best' : '') }, r.show(l), r.sub && r.sub(l) ? el('small', {}, ' ' + r.sub(l)) : null)));
    }));
}

function legCodes(codes) {
  const last = (codes || [])[codes.length - 1];
  return last ? String(last).toUpperCase().replace(/^S(?=\d)/, '').replace(/^DB$|^D25$/, 'Bull') : '';
}

function legList(st, ms) {
  const names = st.players.map(p => p.name);
  const out = [];
  let curSet = null;
  const setScore = {};
  for (const l of ms.legs) {
    if (l.set != null && l.set !== curSet) {
      curSet = l.set;
      const inSet = ms.legs.filter(x => x.set === l.set);
      const counts = names.map((_, i) => inSet.filter(x => x.winner === i).length);
      setScore[l.set] = counts;
      out.push(el('div', { class: 'ms-sethead' },
        el('span', {}, L('Satz ', 'Set ') + l.set),
        el('span', { class: 'num' }, counts.join(' : '))));
    }
    const co = l.checkout != null ? l.checkout + (legCodes(l.checkoutCodes) ? ' · ' + legCodes(l.checkoutCodes) : '') : '–';
    out.push(el('div', { class: 'ms-leg' },
      el('span', { class: 'ms-legno num' }, String(l.legNo)),
      el('span', { class: 'ms-legmain' },
        el('span', { class: 'ms-legwin', style: `--pc:${COLORS[l.winner]}` },
          el('i'), el('span', { class: 'ms-legname' }, names[l.winner]),
          l.starter !== l.winner ? el('em', {}, 'Break') : null),
        el('span', { class: 'ms-legavg num' }, 'Ø ' + l.avg.map(f1).join(' · '))),
      el('span', { class: 'ms-legd num' }, l.darts + ' D'),
      el('span', { class: 'ms-legco num' }, co)));
  }
  return el('div', { class: 'ms-legs' },
    el('div', { class: 'ms-leghead' },
      el('span', {}, '#'), el('span', {}, L('Gewinner · Ø ', 'Winner · avg ') + names.map(n => n.slice(0, 1).toUpperCase()).join('/')), el('span', {}, 'Darts'), el('span', {}, 'Finish')),
    ...out);
}

function bands(lines) {
  const rows = [['180', 'c180'], ['140+', 'c140'], ['100+', 'c100'], ['60+', 'c60']];
  const max = Math.max(1, ...lines.flatMap(l => rows.map(([, k]) => l[k] || 0)));
  return el('div', { class: 'ms-bands' }, ...rows.map(([lab, k]) => el('div', { class: 'ms-band' },
    el('span', { class: 'ms-bl' }, lab),
    el('div', { class: 'ms-bbars' }, ...lines.map((l, i) => el('div', { class: 'ms-bb' },
      el('i', { style: `width:${(l[k] || 0) / max * 100}%;--pc:${COLORS[i]}` }),
      el('b', { class: 'num' }, String(l[k] || 0))))))));
}

function section(title, body, extra) {
  return el('section', { class: 'ms-sec' }, el('h2', { class: 'ms-h' }, title, extra || null), body);
}

function eveningBlock(games, record) {
  const ev = sameEvening(games, record);
  if (ev.length < 2) return null;
  const names = record.players;
  const es = eveningStats(ev, names);
  const rows = [
    { label: L('Matches', 'Matches'), val: l => l.wins, show: l => int(l.wins) },
    { label: L('Legs', 'Legs'), val: l => l.legsWon, show: l => int(l.legsWon) },
    { label: L('Average', 'Average'), val: l => l.avg3, show: l => f1(l.avg3), hero: true },
    { label: L('Doppel-Quote', 'Doubles %'), val: l => l.coPct, show: l => l.coPct == null ? '–' : fmtDec(l.coPct) + ' %', sub: l => l.coAtt ? `${l.coHits}/${l.coAtt}` : '' },
    { label: L('Checkout', 'Checkout'), val: l => l.cvPct, show: l => l.cvPct == null ? '–' : fmtDec(l.cvPct) + ' %', sub: l => l.cvAtt ? `${l.cvHits}/${l.cvAtt}` : '' },
    { label: '180', val: l => l.c180, show: l => int(l.c180) },
    { label: '140+', val: l => l.c140, show: l => int(l.c140) },
    { label: '100+', val: l => l.c100, show: l => int(l.c100) },
    { label: L('Höchstes Finish', 'Highest checkout'), val: l => l.hiCO, show: l => int(l.hiCO) },
    { label: L('Bestes Leg', 'Best leg'), val: l => l.bestLeg, show: l => l.bestLeg == null ? '–' : l.bestLeg + ' D', lower: true }
  ];
  const lines = es.map(e => ({ ...e }));
  const chips = el('div', { class: 'ms-evmatches' }, ...ev.map((g, gi) => {
    const w = (g.results || []).find(r => r.won);
    return el('div', { class: 'ms-evm' + (g.id === record.id ? ' cur' : '') },
      el('span', { class: 'ms-evn' }, L('Spiel ', 'Match ') + (gi + 1)),
      el('b', {}, w ? w.player : '–'),
      el('span', { class: 'num' }, names.map(n => f1((g.results || []).find(r => r.player === n)?.avg3)).join(' · ')));
  }));
  return section(L('Heute Abend', 'Tonight'), el('div', {}, statBoard(lines, rows), chips),
    el('span', { class: 'ms-hsub num' }, ev.length + L(' Spiele', ' matches')));
}

// Volle Match-Auswertung (ersetzt den alten Ergebnis-Dialog fuer X01)
export function renderMatchResult(view, { state, record, games, aborted, onNew, onStats }) {
  view.innerHTML = '';
  view.className = 'view view-result view-ms';
  const ms = computeMatchStats(state);
  const n = state.players.length;
  const sets = !!state.setsTo;
  const totalLegs = ms.players.map(p => p.legsWon);
  const score = sets ? state.setsWon : totalLegs;
  const winner = state.winner >= 0 ? state.winner : -1;
  const mins = record?.durationSec ? Math.max(1, Math.round(record.durationSec / 60)) : null;
  const meta = [
    `${state.start}${state.doubleOut ? ' Double Out' : ''}`,
    sets ? L(`Best of ${state.setsTo} Sätze`, `Best of ${state.setsTo} sets`) : (state.firstTo > 1 ? L(`First to ${state.firstTo}`, `First to ${state.firstTo}`) : null),
    mins ? mins + ' Min' : null
  ].filter(Boolean).join(' · ');

  let hero;
  if (n === 2) {
    const side = (i) => el('div', { class: 'ms-hp' + (winner === i ? ' win' : '') + (i ? ' r' : ''), style: `--pc:${COLORS[i]}` },
      el('span', { class: 'ms-hn' }, state.players[i].name),
      el('span', { class: 'ms-havg num' }, 'Ø ' + f1(ms.players[i].avg3)),
      winner === i ? el('span', { class: 'ms-hwin' }, icon('i-trophy'), L('Sieg', 'Winner')) : null);
    hero = el('div', { class: 'ms-hero' },
      el('div', { class: 'ms-kick' }, aborted ? L('Abgebrochen · gewertet', 'Ended early · saved') : (winner >= 0 ? 'Game Shot and the match' : L('Ergebnis', 'Result'))),
      el('div', { class: 'ms-score' },
        side(0),
        el('div', { class: 'ms-sc num' }, el('b', {}, String(score[0] ?? 0)), el('i', {}, ':'), el('b', {}, String(score[1] ?? 0)),
          el('small', {}, sets ? L('Sätze · Legs ', 'Sets · legs ') + totalLegs.join(':') : 'Legs')),
        side(1)),
      el('div', { class: 'ms-meta' }, meta));
  } else {
    const order = state.players.map((p, i) => i).sort((a, b) => (score[b] - score[a]) || ((ms.players[b].avg3 || 0) - (ms.players[a].avg3 || 0)));
    hero = el('div', { class: 'ms-hero' },
      el('div', { class: 'ms-kick' }, aborted ? L('Abgebrochen · gewertet', 'Ended early · saved') : 'Game Shot'),
      el('h1', { class: 'ms-solo' }, winner >= 0 ? state.players[winner].name + L(' gewinnt', ' wins') : state.players[0].name),
      n > 1 ? el('div', { class: 'ms-rank' }, ...order.map((i, k) => el('span', { style: `--pc:${COLORS[i]}` }, el('b', {}, (k + 1) + '.'), state.players[i].name, el('em', { class: 'num' }, ' ' + score[i])))) : null,
      el('div', { class: 'ms-meta' }, meta));
  }

  const evening = eveningBlock(games || [], record || { players: state.players.map(p => p.name), date: new Date().toISOString(), id: null });
  view.append(...[
    hero,
    section(L('Match-Statistik', 'Match stats'), statBoard(ms.players, matchRows())),
    hitsForMatch(state),
    ms.legs.length ? section(L('Leg für Leg', 'Leg by leg'), legList(state, ms), el('span', { class: 'ms-hsub num' }, ms.legs.length + ' Legs')) : null,
    section(L('Punkte-Verteilung', 'Scoring'), bands(ms.players)),
    evening,
    el('div', { class: 'res-actions ms-actions' },
      el('button', { class: 'btn primary wide', onclick: onNew }, icon('i-target'), L('Neues Spiel', 'New Match')),
      el('button', { class: 'btn wide', onclick: onStats }, icon('i-chart'), L('Gesamt-Statistik', 'All stats')))
  ].filter(Boolean));
  try { window.scrollTo(0, 0); } catch (e) {}
}

// Satz-Ende: Zwischen-Tafel als Blatt ueber dem Spiel (Tippen = weiter)
export function showSetSummary(state, setNo, winnerIdx) {
  document.getElementById('ms-setsheet')?.remove();
  const ms = computeMatchStats(state, { legFilter: e => e.set === setNo });
  const legsInSet = ms.players.map(p => p.legsWon);
  const rows = matchRows().filter(r => ['avg', 'f9', 'c180', 'c140', 'c100', 'hco', 'co'].includes(r.k));
  const close = () => { sheet.classList.add('out'); setTimeout(() => sheet.remove(), 200); };
  const sheet = el('div', { class: 'ms-sheet', id: 'ms-setsheet', role: 'dialog', 'aria-label': L('Satz-Statistik', 'Set stats'), onclick: (e) => { if (e.target === sheet) close(); } },
    el('div', { class: 'ms-sheetcard' },
      el('div', { class: 'ms-kick' }, L('Satz ', 'Set ') + setNo + ' · ' + state.players[winnerIdx].name),
      el('div', { class: 'ms-sheetscore num' },
        state.players.length === 2
          ? [el('span', {}, state.players[0].name), el('b', {}, legsInSet.join(' : ')), el('span', {}, state.players[1].name)]
          : el('b', {}, legsInSet.join(' : '))),
      el('div', { class: 'ms-meta' }, L('Sätze ', 'Sets ') + state.setsWon.join(' : ')),
      statBoard(ms.players, rows),
      el('button', { class: 'btn primary wide', onclick: close }, L('Weiter', 'Continue'))));
  document.body.append(sheet);
  return sheet;
}

// Leg-Ende: Zusatzzeile fuer den GAME-SHOT-Flash
export function legFlashLine(state, legNo) {
  try {
    const ms = computeMatchStats(state, { legFilter: e => e.legNo === legNo });
    const l = ms.legs[0];
    if (!l) return '';
    const parts = [l.darts + ' Darts'];
    if (l.checkout != null) parts.push('Finish ' + l.checkout);
    const a = l.avg[l.winner];
    if (a != null) parts.push('Ø ' + f1(a));
    return parts.join(' · ');
  } catch (e) { return ''; }
}

// ---------------------------------------------------------------- Treffer pro Zahl
// KAY 17.12.: "wie oft treffe ich welche Zahl" - Tabellen + Balken, nur echte Daten.

export function hitSection(throws, { title = null, gamesCount = null } = {}) {
  const h = computeHitStats(throws);
  const wrap = el('div', { class: 'hs' });
  if (h.darts < 3) {
    wrap.append(el('p', { class: 'hs-empty' }, L('Noch zu wenige Darts mit Feld-Eingabe. Jeder Dart über das Zahlenfeld zählt.', 'Not enough darts with segment input yet.')));
    return title ? section(title, wrap) : wrap;
  }
  const pct = (v) => v == null ? '–' : fmtDec(v) + ' %';
  // Kopf-Fakten
  wrap.append(el('div', { class: 'hs-tiles' },
    el('div', { class: 'hs-tile' }, el('b', { class: 'num' }, String(h.darts)), el('span', {}, L('Darts', 'Darts') + (gamesCount ? L(` aus ${gamesCount} Spielen`, ` in ${gamesCount} matches`) : ''))),
    el('div', { class: 'hs-tile' }, el('b', { class: 'num' }, pct(h.missPct)), el('span', {}, L('Daneben', 'Missed board'))),
    el('div', { class: 'hs-tile' }, el('b', { class: 'num' }, pct(h.doublesTotal.pct)), el('span', {}, L('Doppel getroffen', 'Doubles hit') + (h.doublesTotal.att ? ` ${h.doublesTotal.hit}/${h.doublesTotal.att}` : '')))));

  // Tabelle je Zahl
  const max = Math.max(1, ...h.rows.map(r => r.total));
  const used = h.rows.filter(r => r.total > 0);
  const rowEl = (r) => el('div', { class: 'hs-row' },
    el('span', { class: 'hs-num num' }, String(r.n)),
    el('span', { class: 'hs-bar' },
      el('i', { class: 's', style: `width:${r.s / max * 100}%` }),
      el('i', { class: 'd', style: `width:${r.d / max * 100}%` }),
      el('i', { class: 't', style: `width:${r.t / max * 100}%` })),
    el('span', { class: 'hs-c num' }, pct(r.pct)),
    el('span', { class: 'hs-c num' }, fmtDec(r.per3)),
    el('span', { class: 'hs-c num dim' }, r.t ? String(r.t) : '–'));
  const list = el('div', { class: 'hs-table' },
    el('div', { class: 'hs-head' }, el('span', {}, L('Zahl', 'No.')), el('span', {}, L('Darts · S / D / T', 'Darts · S / D / T')), el('span', {}, L('Anteil', 'Share')), el('span', {}, L('je 3 Darts', 'per 3')), el('span', {}, 'Triple')),
    ...used.slice(0, 8).map(rowEl));
  const rest = used.slice(8);
  if (rest.length) {
    const more = el('button', { class: 'hs-more', type: 'button', onclick: () => { more.replaceWith(...rest.map(rowEl)); } }, L(`Alle ${used.length} Zahlen zeigen`, `Show all ${used.length} numbers`));
    list.append(more);
  }
  if (h.outer + h.bull) list.append(el('div', { class: 'hs-row' },
    el('span', { class: 'hs-num num' }, 'Bull'),
    el('span', { class: 'hs-bar' }, el('i', { class: 's', style: `width:${h.outer / max * 100}%` }), el('i', { class: 'd', style: `width:${h.bull / max * 100}%` })),
    el('span', { class: 'hs-c num' }, pct(h.bullPct)), el('span', { class: 'hs-c num' }, fmtDec(Math.round((h.outer + h.bull) / h.darts * 300) / 100)), el('span', { class: 'hs-c num dim' }, '–')));
  wrap.append(el('h3', { class: 'hs-h' }, L('Wo deine Darts landen', 'Where your darts land')),
    el('div', { class: 'hs-legend' }, el('span', {}, el('i', { class: 's' }), 'Single'), el('span', {}, el('i', { class: 'd' }), 'Double'), el('span', {}, el('i', { class: 't' }), 'Triple')),
    list);

  // Streuung um 20 / 19
  const zoneEl = (z) => z.sum < 6 ? null : el('div', { class: 'hs-zone' },
    el('div', { class: 'hs-zh' }, L(`Rund um die ${z.center}`, `Around the ${z.center}`), el('span', { class: 'num' }, z.sum + ' Darts')),
    el('div', { class: 'hs-zparts' }, ...z.parts.map(p => el('div', { class: 'hs-zp' + (p.n === z.center ? ' c' : '') },
      el('b', { class: 'num' }, pct(p.pct)),
      el('span', { class: 'hs-zbar' }, el('i', { style: `height:${p.pct}%` })),
      el('span', { class: 'hs-zn num' }, String(p.n))))),
    el('div', { class: 'hs-zfoot num' }, L(`Triple ${z.center}: `, `Treble ${z.center}: `) + z.triples + 'x'));
  const zs = [zoneEl(h.zone20), zoneEl(h.zone19)].filter(Boolean);
  if (zs.length) wrap.append(el('h3', { class: 'hs-h' }, L('Streuung (Nachbarfelder)', 'Spread (neighbours)')), el('div', { class: 'hs-zones' }, ...zs));

  // Doppel
  if (h.doubles.length) {
    const dmax = Math.max(1, ...h.doubles.map(d => d.att));
    wrap.append(el('h3', { class: 'hs-h' }, L('Doppel-Quote je Feld', 'Hit rate per double'), el('span', { class: 'hs-hsub' }, L('Ziel aus dem Rest', 'target from remaining score'))),
      el('div', { class: 'hs-table dbl' },
        el('div', { class: 'hs-head' }, el('span', {}, L('Doppel', 'Double')), el('span', {}, L('Versuche · Treffer', 'Attempts · hits')), el('span', {}, L('Treffer', 'Hits')), el('span', {}, L('Quote', 'Rate'))),
        ...h.doubles.map(d => el('div', { class: 'hs-row' },
          el('span', { class: 'hs-num num' }, d.target),
          el('span', { class: 'hs-bar' }, el('i', { class: 'att', style: `width:${(d.att - d.hit) / dmax * 100}%` }), el('i', { class: 'hit', style: `width:${d.hit / dmax * 100}%` })),
          el('span', { class: 'hs-c num' }, d.hit + '/' + d.att),
          el('span', { class: 'hs-c num' + (d.pct >= 33 ? ' good' : '') }, pct(d.pct))))));
  } else {
    wrap.append(el('p', { class: 'hs-empty' }, L('Doppel-Quoten erscheinen ab dem nächsten Spiel (Ziel wird ab jetzt pro Dart mitgespeichert).', 'Double rates appear from your next match on.')));
  }
  return title ? section(title, wrap) : wrap;
}

function matchThrows(state, p) {
  return (state.throws[p] || []).map(t => ({ k: t.k, n: t.n, c: t.c, ...(t.atD && t.atRest != null ? { r: t.atRest } : {}) }));
}
export function hitsForMatch(state) {
  if (!state || !Array.isArray(state.throws) || !state.throws.some(t => t && t.length)) return null;
  const n = state.players.length;
  const body = el('div', {});
  const show = (p) => { body.replaceChildren(hitSection(matchThrows(state, p))); tabs && [...tabs.children].forEach((b, i) => b.classList.toggle('on', i === p)); };
  const tabs = n > 1 ? el('div', { class: 'ms-ptabs' }, ...state.players.map((pl, i) => el('button', { type: 'button', onclick: () => show(i) }, pl.name))) : null;
  show(0);
  return section(L('Treffer pro Zahl in %', 'Hits per number in %'), el('div', {}, tabs, body));
}

// KAY 17.12.: Direktvergleich - Trefferquote je Zahl beider Spieler gespiegelt (TV-Tafel)
export function hitCompare(throwsA, throwsB, nameA, nameB) {
  const A = computeHitStats(throwsA), B = computeHitStats(throwsB);
  if (A.darts < 3 && B.darts < 3) return null;
  const byNum = (h) => Object.fromEntries(h.rows.map(r => [r.n, r]));
  const a = byNum(A), b = byNum(B);
  const nums = Object.keys(a).map(Number).filter(n => a[n].total + b[n].total > 0)
    .sort((x, y) => (a[y].pct + b[y].pct) - (a[x].pct + b[x].pct) || y - x);
  const lineA = { name: nameA, h: A, a }, lineB = { name: nameB, h: B, a: b };
  const pct = (v) => v == null ? '–' : fmtDec(v) + ' %';
  const numRow = (n) => ({ neutral: true, label: String(n), val: l => l.a[n].pct, show: l => pct(l.a[n].pct), sub: l => l.a[n].total ? fmtDec(l.a[n].per3) + ' / 3D' : '' });
  const head = [
    { neutral: true, label: L('Darts erfasst', 'Darts recorded'), val: l => l.h.darts, show: l => String(l.h.darts) },
    { label: L('Daneben', 'Missed'), val: l => l.h.missPct, show: l => pct(l.h.missPct), lower: true },
    { label: L('Doppel getroffen', 'Doubles hit'), val: l => l.h.doublesTotal.pct, show: l => pct(l.h.doublesTotal.pct), sub: l => l.h.doublesTotal.att ? `${l.h.doublesTotal.hit}/${l.h.doublesTotal.att}` : '' },
    { label: 'Triple 20', val: l => l.a[20].t, show: l => String(l.a[20].t) },
    { label: 'Triple 19', val: l => l.a[19].t, show: l => String(l.a[19].t) }
  ];
  const names = el('div', { class: 'ms-score hc-names' },
    el('div', { class: 'ms-hp', style: `--pc:${COLORS[0]}` }, el('span', { class: 'ms-hn' }, nameA)),
    el('div', { class: 'ms-hp r', style: `--pc:${COLORS[1]}` }, el('span', { class: 'ms-hn' }, nameB)));
  const body = el('div', {},
    names,
    statBoard([lineA, lineB], head),
    el('h3', { class: 'hs-h' }, L('Anteil der Darts je Zahl', 'Share of darts per number'), el('span', { class: 'hs-hsub' }, L('klein: Treffer je 3 Darts', 'small: hits per 3 darts'))),
    statBoard([lineA, lineB], nums.slice(0, 8).map(numRow)));
  const rest = nums.slice(8);
  if (rest.length) {
    const more = el('button', { class: 'hs-more', type: 'button', onclick: () => more.replaceWith(statBoard([lineA, lineB], rest.map(numRow))) }, L(`Alle ${nums.length} Zahlen zeigen`, `Show all ${nums.length} numbers`));
    body.append(more);
  }
  return body;
}
