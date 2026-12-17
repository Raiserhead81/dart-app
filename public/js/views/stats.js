// Statistik: KPIs, Wochen-Trend, Heatmap, Stärken/Schwächen, Tipps.

import { computePlayerStats, knownPlayers, headToHead, gamesAsAlias } from '/js/core/stats.js';
import { accountAliases } from '/js/core/compare.js';
import { weeklyTrend, weekSummaryText, isoWeekKey, weekLabel, fmt } from '/js/core/weeks.js';
import { analysePlayer, headlineFinding } from '/js/core/analysis.js';
import { tipsFor } from '/js/core/tips.js';
import { buildHeatmap, heatRamp } from '/js/board.js';
import { hitSection } from '/js/views/matchstats-ui.js';
import { throwsOf } from '/js/core/hitstats.js';
import { lineChart } from '/js/charts.js';
import { el, icon, pct } from '/js/util.js';
import { bestRecords } from '/js/core/records.js';
import { countFormat, trendProjection, weeklyAvgSeries } from '/js/core/statsfx.js';
import { store, navigate, rerender } from '/js/app.js';
import { L, fmtDec, fmtDateMed, fmtDateTime } from '/js/core/i18n.js';
import { isStore } from '/js/store.js';
import { getAuth } from '/js/api.js';
import { renderCompareTab, getCachedFriendCompare } from '/js/views/compare.js';

export function renderStats(view, arg) {
  const allGames = store.state.games.filter(g => !g.online || g.synced !== false);
  let games = allGames;
  const players = knownPlayers(allGames);
  // Konto mit mehreren Profilen (z.B. lokales "Kay" + Account "Raiserhead"):
  // eigener Alias, damit Tab 1 dieselben Zahlen zeigt wie der Direktvergleich.
  const MERGED = '@alle-profile';
  const accountNames = (!isStore() && getAuth())
    ? accountAliases(allGames, getAuth()?.name, (store.state.friends || []).map(f => f.name)).filter(a => players.some(p => p.player === a))
    : [];
  const mergedLabel = accountNames.length >= 2 ? accountNames.join(' + ') : null;
  const isCompare = arg === 'compare' || (typeof arg === 'string' && arg.startsWith('compare/'));
  const targetOpponent = (typeof arg === 'string' && arg.startsWith('compare/')) ? arg.slice('compare/'.length) : null;

  const statsTabs = () => el('div', { class: 'theme-seg stats-tabs', role: 'tablist', 'aria-label': L('Statistik-Ansicht', 'Stats view') },
    el('button', {
      type: 'button',
      role: 'tab',
      'aria-selected': String(!isCompare),
      class: 'theme-opt' + (!isCompare ? ' on' : ''),
      onclick: () => { if (isCompare) navigate('#/stats'); }
    }, L('Meine Statistik', 'My Stats')),
    el('button', {
      type: 'button',
      role: 'tab',
      'aria-selected': String(isCompare),
      class: 'theme-opt' + (isCompare ? ' on' : ''),
      onclick: () => { if (!isCompare) navigate('#/stats/compare'); }
    }, L('Direktvergleich', 'Head-to-Head'))
  );

  if (isCompare) {
    view.append(
      el('p', { class: 'kicker', style: 'margin:0' }, L('Statistik', 'Stats')),
      el('h1', { style: 'margin:2px 0 10px' }, L('Direktvergleich', 'Head-to-Head')),
      statsTabs()
    );
    renderCompareTab(view, { games, players, targetOpponent, showReplay });
    return;
  }
  const ZWEIT = 'font-size:12.5px;line-height:1.5;color:#c2c5c8';
  const PILL = 'appearance:none;-webkit-appearance:none;min-height:40px;padding:0 34px 0 12px;border-radius:10px;background:#292d30 url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' width=\'14\' height=\'9\' viewBox=\'0 0 14 9\'%3E%3Cpath d=\'M1 1l6 6 6-6\' fill=\'none\' stroke=\'%23a5aaae\' stroke-width=\'2\' stroke-linecap=\'round\' stroke-linejoin=\'round\'/%3E%3C/svg%3E") no-repeat right 11px center;color:#f4f4f2;border:1.5px solid #43494e;font-weight:700;max-width:180px';

  if (!players.length) {
    const tgt = icon('i-target');
    tgt.style.cssText = 'width:48px;height:48px;color:#f4f4f2;flex:none';
    const tile = (label, wert, erklaerung, gross) => el('div', { class: 'previewtile', style: 'padding:12px 12px 26px' + (gross ? ';text-align:left' : '') },
      gross ? el('span', { class: 'rebadge', style: 'position:absolute;top:12px;right:12px;border-color:#43494e;color:#d6d8da;font-size:10px' }, L('BEISPIELWERT', 'SAMPLE')) : '',
      el('div', { style: 'font-size:11px;font-weight:700;color:#a5aaae;white-space:nowrap' }, label),
      el('div', { class: 'num', style: 'color:#d6d8da' + ';font-size:' + (gross ? '44px' : '26px') + ';font-weight:900;line-height:1.05;margin:' + (gross ? '4px 0' : '2px 0') }, wert),
      el('div', { style: 'font-size:11px;line-height:1.35;color:#a5aaae;min-height:' + (gross ? '0' : '30px') }, erklaerung));
    view.append(
      el('p', { class: 'kicker', style: 'margin:0' }, L('Statistik', 'Stats')),
      el('h1', { style: 'margin:2px 0 10px' }, L('Noch keine Spiele', 'No matches yet')),
      statsTabs(),
      el('div', { class: 'setup-card', style: 'min-height:calc(100dvh - var(--nav-h) - 136px);display:flex;flex-direction:column;padding:28px 16px 18px' },
        el('div', { style: 'text-align:center' },
          tgt,
          el('div', { style: 'font-size:20px;font-weight:900;color:#f4f4f2;line-height:1.25;margin:14px 0 8px' }, L('Deine Statistik beginnt mit dem ersten Dart.', 'Your stats start with your first dart.')),
          el('div', { style: ZWEIT + ';text-align:center;max-width:310px;margin:0 auto' }, L('Spiele ein X01 oder ein Training, ab dem ersten Spiel zeigt dir die App deine Werte.', 'Play an X01 match or training drill, and your stats appear right after your first game.'))),
        el('div', { style: 'flex:1;min-height:20px' }),
        el('div', { class: 'kicker', style: 'margin-bottom:10px' }, L('So sieht dein Screen dann aus', 'Preview of your stats screen')),
        tile(L('3-Dart-Ø', '3-Dart Avg'), fmtDec('62.4'), L('Punkte pro 3 Darts', 'Points per 3 darts'), true),
        el('div', { class: 'previewgrid', style: 'grid-template-columns:repeat(2,minmax(0,1fr));margin-top:8px' },
          tile(L('Doppel-Quote', 'Doubles %'), '38%', L('Doppel-Darts getroffen', 'Double darts hit')),
          tile(L('Bestes Leg', 'Best Leg'), '21', L('Darts im schnellsten Leg', 'Darts in fastest leg'))),
        el('p', { style: ZWEIT + ';margin:12px 0 14px;text-align:center' }, L('Beispielwerte, deine echten Zahlen erscheinen ab dem ersten Spiel.', 'Sample figures, your real stats appear after your first match.')),
        el('button', { class: 'btn primary wide', onclick: () => { location.hash = '#/play'; } }, L('Jetzt spielen', 'Play now'))
      )
    );
    return;
  }

  let current = arg || store.state.statsPlayer || players[0].player;
  if (current === MERGED && !mergedLabel) current = players[0].player;
  store.state.statsPlayer = current;
  if (mergedLabel && current === MERGED) games = gamesAsAlias(allGames, accountNames, MERGED);

  const sel = el('select', {
    'aria-label': L('Spieler wählen', 'Select player'),
    style: PILL,
    onchange: (e) => { store.state.statsPlayer = e.target.value; store.save(); rerender(); }
  },
    ...(mergedLabel ? [el('option', { value: MERGED, selected: current === MERGED ? '' : null }, L('Alle Profile', 'All profiles'))] : []),
    ...players.map(p => el('option', { value: p.player, selected: p.player === current ? '' : null }, p.player)));

  const stats = computePlayerStats(games, current);
  const trend = weeklyTrend(games, current, 12);
  const analysis = analysePlayer(stats);
  const tips = tipsFor(analysis);

  const kicker = el('p', { class: 'kicker', style: 'margin:0' }, L('Statistik', 'Stats'));
  const h1 = el('h1', { style: 'margin:2px 0 14px' }, current === MERGED ? mergedLabel : current);
  const card = el('div', { class: 'setup-card' });
  const sect = (t, n) => el('div', { class: 'sect-head', style: 'font-size:13px;font-weight:800;letter-spacing:.06em;color:#d6d8da !important;margin-top:14px;padding-top:14px' },
    el('span', { class: 'snr', style: 'margin-right:9px' }, String(n)), ' ' + t);
  const mini = (wert, label, gold) => el('div', { class: 'heromini', style: 'min-width:0' },
    el('div', { class: 'v', style: 'font-size:17px;font-weight:800;line-height:1.25;color:' + (gold ? '#f4f4f2' : '#f4f4f2') }, wert),
    el('div', { class: 'kicker', style: 'margin-top:2px;color:#d0d2d4 !important;letter-spacing:.04em !important;font-size:12px !important;line-height:1.3' }, label));

  const delta = trend[11]?.delta;
  const badge = (d, invert = false) => {
    if (d == null || isNaN(d)) return '';
    const good = invert ? d < 0 : d > 0;
    return el('span', {
      class: 'badge' + (good ? '' : ' down'),
      style: good ? null : 'border-color:rgba(201,67,67,.45) !important;color:#e46a6a !important'
    }, (good ? '▲ ' : '▼ ') + fmt(Math.abs(d)));
  };

  // C1 HERO
  card.append(
    el('div', { style: 'display:flex;justify-content:space-between;align-items:center;gap:10px' },
      el('div', { class: 'kicker', style: 'flex:1;min-width:0' }, L('3-Dart-Ø', '3-Dart Avg')),
      sel),
    el('div', { class: 'hero-num', style: 'font-size:64px !important;line-height:1;letter-spacing:-.02em;margin-top:2px' }, fmt(stats.avg3)),
    el('div', { style: 'display:flex;justify-content:space-between;align-items:center;margin-top:6px' },
      el('span', { style: ZWEIT }, L('Punkte je 3 Darts', 'Points per 3 darts')),
      el('span', { style: 'display:inline-flex;align-items:center;gap:6px;flex:none' },
        delta?.avg != null && !isNaN(delta?.avg) ? badge(delta?.avg) : '',
        el('span', { style: ZWEIT }, delta?.avg != null && !isNaN(delta?.avg) ? L('zur Vorwoche', 'vs last week') : L('Noch kein Vergleich zur Vorwoche', 'No prior week yet')))),
    el('div', { class: 'herominis' },
      mini(String(stats.counts.c180), L('180er', '180s')),
      mini(String(stats.counts.c100), '100+'),
      mini(String(stats.counts.c140), '140+'),
      mini(fmt(stats.dartsPerLeg), 'Darts/Leg'))
  );

  // C2 LETZTES MATCH
  const lastGame = games.filter(g => g.kind === 'x01' && (g.results || []).some(r => r.player === current)).slice(-1)[0];
  if (lastGame) {
    const r = lastGame.results.find(x => x.player === current);
    const opp = (lastGame.results || []).find(x => x.player !== current);
    const co = r.checkouts?.attempts ? Math.round(r.checkouts.hits / r.checkouts.attempts * 100) + '%' : '-';
    card.append(el('div', { class: 'listitem', id: 'lastmatch', style: 'flex-direction:column;align-items:stretch;gap:10px;margin:12px 0 16px' },
      el('div', {},
        el('div', { class: 'kicker' }, L('Letztes Match', 'Last Match') + (lastGame.date ? ' · ' + fmtDateMed(lastGame.date) : '')),
        el('div', { style: 'font-size:15px;font-weight:800;color:#f4f4f2;margin-top:2px' }, (lastGame.label || 'X01') + (opp ? ' · ' + r.legsWon + ':' + opp.legsWon + L(' gegen ', ' vs ') + opp.player : ''))),
      el('div', { class: 'herominis', style: 'gap:2px' },
        mini(fmt(r.avg3 ?? (r.darts > 0 ? r.points / r.darts * 3 : null)), L('3-Dart-Ø', '3-Dart Avg')),
        mini(co, 'Checkout'),
        mini(String(r.darts), 'Darts'),
        mini(r.legsWon + '/' + r.legsPlayed, 'Legs'))
    ));
  }

  // C3 BESTMARKE
  const played = trend.filter(t => t.stats.darts > 0);
  if (played.length >= 2) {
    const last = played[played.length - 1];
    const bestAvg = Math.max(...played.map(t => t.stats.avg3 || 0));
    const bestCo = Math.max(...played.map(t => t.stats.checkout.pct || 0));
    const pbAvg = (last.stats.avg3 || 0) >= bestAvg && bestAvg > 0;
    const pbCo = (last.stats.checkout.pct || 0) >= bestCo && bestCo > 0;
    if (pbAvg || pbCo) {
      try { navigator.vibrate && navigator.vibrate([60, 80, 60, 80, 200]); } catch (e) { /* egal */ }
      card.append(el('div', { class: 'pbcard record', style: 'margin:12px 0 16px' },
        el('div', { class: 'kick' }, L('Neue Bestmarke', 'New Personal Best')),
        el('div', { class: 'big' }, pbAvg ? fmt(last.stats.avg3) : pct(last.stats.checkout.pct)),
        el('div', { style: 'font-size:13px;line-height:1.45;color:#d6d8da' }, pbAvg
          ? L('Persönlicher 3-Dart-Avg-Rekord in ' + last.label + ', starke Woche!', 'Personal best 3-dart average in ' + last.label + ', great week!')
          : L('Beste Checkout-Quote aller Zeiten in ' + last.label + ', eiskalt!', 'All-time best checkout rate in ' + last.label + ', ice cold!'))));
    }
  }

  // C4 SEKTION 1 Kennzahlen
  card.append(sect(L('Kennzahlen', 'Key Metrics'), 1));
  const kpi = (label, wert, erklaerung) => el('div', { class: 'kpi' },
    el('div', { class: 'kicker' }, label),
    el('div', { class: 'num' }, wert),
    el('div', { style: ZWEIT + ';margin-top:4px' }, erklaerung));
  card.append(
    el('div', { style: 'display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px' },
      kpi('First 9', fmt(stats.first9), L('Punkte je 3 Darts zu Leg-Beginn', 'Points per 3 darts at leg start')),
      kpi(L('Doppel-Quote', 'Doubles %'), pct(stats.doubles.pct), stats.doubles.attempts > 0 ? stats.doubles.hits + L(' von ', ' of ') + stats.doubles.attempts + L(' Doppel-Darts getroffen', ' double darts hit') : L('Noch keine Doppel-Versuche', 'No double attempts yet')),
      kpi(L('Checkout-Quote', 'Checkout %'), pct(stats.checkout.pct), stats.checkout.attempts > 0 ? stats.checkout.hits + L(' von ', ' of ') + stats.checkout.attempts + L(' Versuchen verwandelt', ' checkouts converted') : L('Noch keine Checkout-Versuche', 'No checkout attempts yet')),
      kpi(L('T20-Quote', 'T20 %'), stats.t20.pct != null ? fmt(stats.t20.pct) + '%' : '-', stats.t20.hits + L(' von ', ' of ') + stats.t20.darts + L(' Darts aufs Triple 20', ' darts at Treble 20'))),
    el('div', { class: 'listitem', style: 'margin-top:10px' },
      el('span', { class: 'kicker', style: 'flex:none' }, L('Basis', 'Sample')),
      el('span', { style: ZWEIT }, stats.games + L(' Spiele · ', ' matches · ') + stats.legsWon + L(' von ', ' of ') + stats.legsPlayed + L(' Legs gewonnen · ', ' legs won · ') + stats.darts + L(' Darts geworfen', ' darts thrown')))
  );

  // C5 SEKTION 2 Wochenverlauf
  const avgs = trend.map(t => t.stats.avg3 || 0);
  const maxA = Math.max(10, ...avgs);
  const bestIdx = avgs.indexOf(Math.max(...avgs));
  const withData = trend.filter(t => t.stats.darts > 0);
  const valid = avgs.filter(v => v > 0);
  const avgAll = valid.length ? valid.reduce((a, b) => a + b, 0) / valid.length : 0;

  const rows = trend.slice(-8).reverse();
  const kwLabel = (t) => t.label.replace(/^KW/, 'KW ');
  const wochenFakten = (t) => weekSummaryText(t).replace(t.label + ':', '').split(', ').map(x => x.trim()).filter(Boolean)
    .filter(x => !(t.delta && t.delta.avg != null && /^Avg [+-]/.test(x)))
    .map(x => x.replace(/^(Doppel|Doubles|Checkout) (.+?)→(.+)$/, (m, a, vorher, jetzt) =>
      vorher === '?' ? a + L(' jetzt ', ' now ') + jetzt : a + L(' jetzt ', ' now ') + jetzt + L(' (vorher ', ' (was ') + vorher + '%)'))
    .join(' · ');
  const oPos = avgAll > 0 ? Math.min(98, Math.max(2, Math.round(avgAll / maxA * 100))) : null;
  const spur = (fuellung) => el('div', { style: 'position:relative;height:10px;border-radius:5px;background:#292d30;overflow:hidden' },
    fuellung,
    oPos != null ? el('i', { style: 'position:absolute;top:0;bottom:0;left:' + oPos + '%;width:2px;margin-left:-1px;background:rgba(236,238,242,.78)' }) : '');
  card.append(
    sect(L('Wochenverlauf', 'Weekly Trend'), 2),
    el('p', { style: ZWEIT + ';margin:0 0 10px' }, withData.length < 2
      ? L('Deine Woche auf einen Blick', 'Your week at a glance')
      : L('3-Dart-Ø je Kalenderwoche, neueste zuerst.', '3-dart average per week, newest first.')),
    el('div', { class: 'avgline', style: 'padding:2px 0 6px' },
      el('span', { class: 'avglbl', style: ZWEIT }, withData.length === 1 ? L('Ø deiner aktiven Woche', 'Avg of your active week') : L('Ø aller ' + withData.length + ' Wochen mit Würfen', 'Avg across ' + withData.length + ' active weeks')),
      el('span', { class: 'num', style: 'font-size:20px;font-weight:900;color:#f4f4f2' }, avgAll > 0 ? fmt(Math.round(avgAll * 10) / 10) : '-')));
  const pauseRun = [];
  for (const t of rows) {
    const hatDaten = t.stats.darts > 0;
    const istJetzt = trend.indexOf(t) === trend.length - 1;
    if (!hatDaten) {
      // KAY 12.12.: aufeinanderfolgende Pausen-Wochen als EINE ruhige Zeile statt 8x derselbe Satz
      if (pauseRun.length && pauseRun[pauseRun.length - 1].next === t) { pauseRun[pauseRun.length - 1].weeks.push(t); pauseRun[pauseRun.length - 1].next = rows[rows.indexOf(t) + 1]; continue; }
      const grp = { weeks: [t], next: rows[rows.indexOf(t) + 1], row: el('div', { class: 'wk-pause' }) };
      pauseRun.push(grp);
      card.append(grp.row);
      continue;
    }
    const v = t.stats.darts > 0 ? (t.stats.avg3 || 0) : 0;
    const breite = v > 0 ? Math.max(6, Math.round(v / maxA * 100)) : 0;
    const istBest = trend.indexOf(t) === bestIdx && v > 0;
    card.append(el('div', { style: 'display:grid;grid-template-columns:54px minmax(0,1fr) 52px;align-items:center;column-gap:10px;row-gap:6px;padding:10px 0;border-bottom:1px solid #353a3e' },
      el('div', { class: 'kicker', style: 'white-space:nowrap' + (istJetzt ? ';color:#f4f4f2' : '') }, kwLabel(t)),
      spur(el('div', { style: 'height:100%;width:' + breite + '%;border-radius:5px;background:' + (istBest ? '#f4f4f2' : '#6b7176') })),
      el('div', { class: 'num', style: 'font-weight:800;text-align:right;font-size:17px' }, fmt(Math.round(v * 10) / 10)),
      el('div', { style: 'grid-column:1 / -1;display:flex;flex-wrap:wrap;align-items:center;column-gap:8px;row-gap:2px' },
        badge(t.delta?.avg),
        el('span', { style: ZWEIT + ';flex:1;min-width:180px' }, wochenFakten(t)))));
  }
  for (const g of pauseRun) {
    const nums = g.weeks.map(w => kwLabel(w).replace(/^KW /, ''));
    const lbl = nums.length === 1 ? 'KW ' + nums[0] : 'KW ' + nums[nums.length - 1] + L(' bis ', ' to ') + nums[0];
    g.row.append(el('span', { class: 'kicker', style: 'white-space:nowrap' }, lbl),
      el('span', { class: 'wk-pause-t' }, nums.length === 1 ? L('Pause', 'Break') : L(nums.length + ' Wochen Pause', nums.length + ' weeks off')));
  }
  if (withData.length < 2) {
    card.append(el('div', { style: ZWEIT + ';margin-top:8px' }, L('Nächste Woche wächst hier dein erster Verlaufs-Balken', 'Next week your first trend bar will appear here')));
  }
  if (withData.length >= 2) card.append(el('div', { class: 'legend', style: 'margin-top:12px;row-gap:6px' },
    el('span', { style: ZWEIT + ';display:inline-flex;align-items:center;gap:6px' }, el('i', { class: 'heat-swatch', style: 'background:#f4f4f2' }), L('Beste Woche', 'Best week')),
    el('span', { style: ZWEIT + ';display:inline-flex;align-items:center;gap:6px' }, el('i', { class: 'heat-swatch', style: 'background:#6b7176' }), L('übrige Wochen', 'other weeks')),
    el('span', { style: ZWEIT + ';display:inline-flex;align-items:center;gap:6px' }, el('i', { style: 'display:inline-block;width:2px;height:12px;background:rgba(236,238,242,.78)' }), L('Ø aller Wochen', 'Overall avg')),
    el('span', { style: ZWEIT }, L('Volle Balkenlänge = ' + fmt(maxA) + ' (beste Woche)', 'Full bar = ' + fmt(maxA) + ' (best week)'))));

  (() => {
    const proj = trendProjection(weeklyAvgSeries(trend), 4);
    if (!proj) return;
    const bis = new Date(); bis.setDate(bis.getDate() + 7 * proj.horizon);
    const kw = weekLabel(isoWeekKey(bis));
    const glyph = proj.direction === 'up' ? '↗' : proj.direction === 'down' ? '↘' : '→';
    const wort = proj.direction === 'up' ? L('steigend', 'rising') : proj.direction === 'down' ? L('fallend', 'falling') : L('stabil', 'steady');
    const farbe = proj.direction === 'up' ? '#f4f4f2' : proj.direction === 'down' ? '#ef5a6f' : '#a5aaae';
    card.append(el('div', { class: 'pa', style: 'display:flex;align-items:center;gap:10px;margin-top:10px;padding:10px 12px;border-radius:10px;background:#292d30;border:1px solid #353a3e' },
      el('span', { style: 'font-size:18px;font-weight:900;color:' + farbe + ';flex:none' }, glyph),
      el('span', { style: ZWEIT + ';flex:1;min-width:0' },
        L('Über deine ' + proj.points + ' Wochen mit Würfen: ' + wort + '.', 'Across your ' + proj.points + ' active weeks: ' + wort + '.'),
        proj.mixed ? L(' Die letzte Woche lag ' + fmtDec(Math.abs(proj.lastDelta)) + (proj.lastDelta < 0 ? ' darunter' : ' darüber') + ', das ändert die Richtung noch nicht.', ' Last week was ' + fmtDec(Math.abs(proj.lastDelta)) + (proj.lastDelta < 0 ? ' lower' : ' higher') + ', which does not change the direction yet.') : '',
        L(' Hält die Richtung an, liegst du in ' + proj.horizon + ' Wochen (' + kw + ') bei einem 3-Dart-Ø von ',
          ' At this pace, in ' + proj.horizon + ' weeks (' + kw + ') your 3-dart avg reaches '),
        el('b', { style: 'font-size:17px;font-weight:900;color:#f4f4f2;white-space:nowrap' }, fmtDec(proj.projected)), '.')));
  })();

  // KAY 17.12.: nach oben geholt - direkt unter die Kennzahlen (war ganz unten, Kay hat es nicht gefunden)
  // KAY 17.12.: Treffer pro Zahl + Doppel-Quote je Feld (nur echte Daten)
  {
    const th = throwsOf(games, current);
    if (th.length >= 3) {
      const nG = games.filter(g => (g.boardThrows || []).some(t => t.p === current)).length;
      card.append(sect(L('Treffer pro Zahl in %', 'Hits per number in %'), 2), hitSection(th, { gamesCount: nG }));
    }
  }

  // E SEKTION 3 Rekorde
  const recs = bestRecords(games, current);
  const recItems = [
    [L('Beste Avg', 'Best Avg'), recs.avg?.v != null ? fmt(recs.avg.v) : '-', recs.avg?.date],
    [L('Beste Checkout', 'Best Checkout'), recs.checkout?.v != null ? pct(recs.checkout.v) : '-', recs.checkout?.date],
    [L('Schnellstes Leg', 'Fastest Leg'), recs.fastestLeg ? recs.fastestLeg.darts + ' Darts' : '-', recs.fastestLeg?.date],
    [L('Meiste 180er', 'Most 180s'), recs.most180 ? String(recs.most180.n) : '-', recs.most180?.date]
  ];
  const erreicht = recItems.filter(([, v]) => v !== '-');
  card.append(sect(L('Rekorde', 'Records'), 3),
    erreicht.length
      ? el('div', { style: 'display:flex;flex-direction:column;gap:8px' }, ...erreicht.map(([l, v, d]) => el('div', { class: 'listitem', style: 'padding:10px 12px !important' },
        el('div', { class: 'grow', style: 'min-width:0' },
          el('div', { style: 'font-size:14px;font-weight:800;color:#f4f4f2;white-space:nowrap' }, l),
          el('div', { style: ZWEIT }, d)),
        el('div', { class: 'num', style: 'font-size:24px;font-weight:800;color:#f4f4f2;text-align:right;flex:none' }, v))))
      : el('p', { style: ZWEIT + ';margin:0' }, L('Noch keine Rekorde, dein erstes X01-Spiel schreibt die ersten.', 'No records yet, your first X01 match sets them.')));

  // F SEKTION 4 Gegeneinander
  const others = players.filter(p => p.player !== current && !(current === MERGED && accountNames.includes(p.player)));
  if (others.length) {
    const cmpState = { b: store.state.statsCompare || others[0].player };
    if (!others.some(o => o.player === cmpState.b)) cmpState.b = others[0].player;
    const cmpSel = el('select', {
      'aria-label': L('Gegner wählen', 'Select opponent'),
      style: PILL,
      onchange: (e) => { store.state.statsCompare = e.target.value; store.save(); rerender(); }
    }, ...others.map(o => el('option', { value: o.player, selected: o.player === cmpState.b ? '' : null }, o.player)));
    const bName = cmpState.b;
    const sb = computePlayerStats(games, bName);
    const h2h = headToHead(games, current, bName);
    const row = (label, va, vb, na, nb) => {
      const gold = 'color:#f4f4f2;font-weight:800';
      const norm = 'font-weight:600;color:#a5aaae';
      const aBest = na != null && nb != null && na > nb;
      const bBest = na != null && nb != null && nb > na;
      return el('div', { style: 'display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);align-items:center;gap:10px;padding:7px 0;border-bottom:1px solid #353a3e;font-size:14px' },
        el('div', { style: 'text-align:left;' + (aBest ? gold : norm) }, va),
        el('div', { class: 'kicker' }, label),
        el('div', { style: 'text-align:right;' + (bBest ? gold : norm) }, vb));
    };
    card.append(sect(L('Gegeneinander', 'Head-to-Head'), 4),
      el('div', { id: 'compare' },
        el('div', { style: 'display:flex;justify-content:space-between;align-items:center;gap:10px' },
          el('div', { class: 'kicker' }, L('Gegner', 'Opponent')),
          cmpSel),
        el('div', { class: 'cmphead', style: 'margin-top:6px;display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);align-items:start;gap:10px' },
          el('div', { class: 'name' }, current),
          el('div', { style: 'text-align:center' },
            el('div', { class: 'h2h num', style: 'font-size:22px;font-weight:900;color:#f4f4f2' }, h2h.games ? h2h.winsA + ':' + h2h.winsB : '–:–'),
            el('div', { class: 'kicker', style: 'margin-top:2px' }, L('Siege', 'Wins'))),
          el('div', { class: 'name right', style: 'text-align:right' }, bName)),
        el('div', { style: ZWEIT + ';margin:6px 0 12px;text-align:center' },
          (h2h.games ? h2h.games + L(' gemeinsame Spiele', ' matches played together') : L('Noch kein gemeinsames Spiel', 'No head-to-head match yet')) + L(' · der bessere Wert ist hell', ' · the better stat is bright')),
        el('div', { style: 'display:flex;flex-direction:column;gap:6px' },
          row(L('3-Dart-Ø', '3-Dart Avg'), fmt(stats.avg3), fmt(sb.avg3), stats.avg3, sb.avg3),
          row('First 9', fmt(stats.first9), fmt(sb.first9), stats.first9, sb.first9),
          row(L('Doppel-Quote', 'Doubles %'), pct(stats.doubles.pct), pct(sb.doubles.pct), stats.doubles.pct, sb.doubles.pct),
          row(L('Checkout-Quote', 'Checkout %'), pct(stats.checkout.pct), pct(sb.checkout.pct), stats.checkout.pct, sb.checkout.pct),
          row(L('180er', '180s'), String(stats.counts.c180), String(sb.counts.c180), stats.counts.c180, sb.counts.c180),
          row('100+', String(stats.counts.c100), String(sb.counts.c100), stats.counts.c100, sb.counts.c100),
          row(L('Gewonnene Legs', 'Legs Won'), String(stats.legsWon), String(sb.legsWon), stats.legsWon, sb.legsWon)),
        el('button', {
          type: 'button',
          class: 'btn wide mt',
          onclick: () => navigate('#/stats/compare/' + encodeURIComponent(bName))
        }, L('Vollständigen Direktvergleich öffnen', 'Open Full Head-to-Head'))));
  } else if (!isStore() && (getAuth() || (store.state.friends && store.state.friends.length))) {
    const cached = getCachedFriendCompare();
    const firstFriend = cached?.friends?.[0]?.name || store.state.friends?.[0]?.name || '';
    card.append(sect(L('Gegeneinander', 'Head-to-Head'), 4),
      el('div', { id: 'compare' },
        el('p', { style: ZWEIT + ';margin:0 0 10px' }, L('Vergleiche dich direkt mit deinen Online-Freunden.', 'Compare yourself directly with your online friends.')),
        el('button', {
          type: 'button',
          class: 'btn wide',
          onclick: () => navigate(firstFriend ? '#/stats/compare/' + encodeURIComponent(firstFriend) : '#/stats/compare')
        }, firstFriend ? L('Direktvergleich mit ' + firstFriend, 'Compare with ' + firstFriend) : L('Freunde-Direktvergleich öffnen', 'Open Friend Comparison'))));
  }

  // G SEKTION 5 Analyse & Tipps
  const zi = (id, farbe) => { const s = icon(id); s.style.color = farbe; s.style.flex = 'none'; return s; };
  card.append(sect(L('Analyse & Trainings-Tipps', 'Analysis & Practice Tips'), 5));
  const genug = analysis.dataQuality.enough, schwach = analysis.weaknesses, stark = analysis.strengths;
  if (genug && schwach.length) {
    const w = schwach[0];
    const ix = icon('i-x'); ix.style.cssText = 'width:24px;height:24px;color:#ef5a6f;flex:none;margin-top:1px';
    card.append(el('div', { class: 'listitem weak', style: 'padding:14px 12px !important' },
      ix,
      el('div', { class: 'grow' },
        el('div', { class: 'kicker' }, L('Größte Baustelle', 'Top Focus Area')),
        el('div', { style: 'font-size:18px;font-weight:900;color:#f4f4f2;margin:2px 0 4px' }, w.title),
        el('div', { style: 'font-size:13px;line-height:1.5;color:#d6d8da' }, w.detail))));
  } else {
    card.append(el('div', { class: 'listitem', style: 'align-items:flex-start' },
      genug ? zi('i-check', '#f4f4f2') : zi('i-target', '#a5aaae'),
      el('div', { style: 'font-size:13.5px;line-height:1.5;color:#d6d8da' }, headlineFinding(analysis) + (genug ? '' : L(' Regeln greifen ab ca. 60 Darts.', ' Analysis kicks in after ~60 darts.')))));
  }
  card.append(el('div', { class: 'list', style: 'margin-top:10px' },
    ...(genug && schwach.length ? schwach.slice(1, 3) : schwach.slice(0, 3)).map(w => el('div', { class: 'listitem weak' },
      zi('i-x', '#ef5a6f'),
      el('div', { class: 'grow' },
        el('div', { class: 'title', style: 'font-size:15px' }, w.title),
        el('div', { style: 'font-size:12.5px;line-height:1.45;color:#a5aaae' }, w.detail)))),
    ...stark.slice(0, 3).map(w => el('div', { class: 'listitem strong' },
      zi('i-check', '#f4f4f2'),
      el('div', { class: 'grow' },
        el('div', { class: 'title', style: 'font-size:15px' }, w.title),
        el('div', { style: 'font-size:12.5px;line-height:1.45;color:#a5aaae' }, w.detail))))));

  if (tips.length) {
    card.append(el('div', { class: 'list', style: 'margin-top:12px' },
      ...tips.map(tip => el('div', { class: 'listitem', style: 'flex-direction:column;align-items:stretch;gap:8px' },
        el('div', { class: 'kicker' }, L('Tipp ', 'Tip ') + tip.rank + ' · ' + tip.weakness),
        el('div', { style: 'font-size:16px;font-weight:800;color:#f4f4f2' }, tip.title),
        ...(() => {
          const teile = String(tip.text).split(/(?=(?:Ziel|Regel|Target|Rule):\s)/);
          const kern = teile.slice(1).join(' ').trim();
          return [
            el('p', { style: 'margin:0;font-size:13.5px;line-height:1.55;color:#dfe3ea' }, teile[0].trim()),
            kern ? el('div', { style: 'margin-top:8px;padding:8px 12px;border-left:3px solid #f4f4f2;background:#292d30;border-radius:0 10px 10px 0;font-size:13.5px;line-height:1.5;color:#f4f4f2;font-weight:700' }, kern) : ''
          ];
        })(),
        el('button', { class: 'btn', onclick: () => { location.hash = '#/training/' + tip.training; } },
          icon('i-bolt'), L(tip.trainingLabel + ' starten', 'Start ' + tip.trainingLabel))))));
  }

  // H SEKTION 6 Trefferbild
  const boardCounts = {};
  for (const g of games) {
    for (const t of g.boardThrows || []) {
      if (t.p !== current) continue;
      boardCounts[t.c] = (boardCounts[t.c] || 0) + 1;
    }
  }
  const heatEntries = Object.values(boardCounts).reduce((a, b) => a + b, 0);
  // 13.12.: Bereiche ohne Daten nicht je mit eigener Ueberschrift, sondern am Ende als EINE kompakte Liste
  const leer = [];
  if (!heatEntries) leer.push([L('Trefferbild', 'Hit Map'), L('mit Dartboard-Eingabe', 'with dartboard input')]);
  else card.append(sect(L('Trefferbild', 'Hit Map'), 6),
    heatEntries
      ? el('div', { style: 'display:flex;align-items:baseline;gap:10px;margin-bottom:10px' },
        el('span', { class: 'num', style: 'font-size:30px;font-weight:900;color:#f4f4f2;line-height:1' }, String(heatEntries)),
        el('span', { style: ZWEIT }, heatEntries === 1 ? L('gewerteter Dart auf dem Board', 'scored dart on the board') : L('gewertete Darts auf dem Board', 'scored darts on the board')))
      : '');
  if (heatEntries >= 5) {
    const heat = buildHeatmap(boardCounts, { size: 440 });
    heat.style.cssText = 'display:block;width:100%;max-width:440px;height:auto;margin:0 auto';
    card.append(heat,
      el('div', { class: 'heat-legend mt', style: 'justify-content:center;gap:5px;font-size:12px;color:#d6d8da;margin-top:16px' },
        el('span', { style: 'margin-right:5px' }, L('selten', 'rare')),
        ...[0, 0.25, 0.5, 0.75, 1].map(x => el('i', { class: 'heat-swatch', style: 'width:26px;height:16px;border-radius:4px;background:' + heatRamp(x) + (x === 0 ? ';outline:1px solid #43494e' : '') })),
        el('span', { style: 'margin-left:5px' }, L('oft', 'often'))));
  } else if (heatEntries) {
    card.append(el('p', { style: ZWEIT }, L('Wirf über das Board ein, dann erscheint hier, welche Felder du triffst und welche verfehlst.', 'Enter throws on the board to see which segments you hit most often.')));
  }

  // I SEKTION 7 Letzte Spiele
  const mine = games.filter(g => (g.results || []).some(r => r.player === current))
    .slice().sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 8); // neueste zuerst, auch nach Sync
  card.append(sect(L('Letzte Spiele', 'Recent Matches'), 7));
  if (mine.length) {
    const ergVon = (g) => g.results?.find(r => r.player === current);
    const x01 = mine.filter(g => g.kind === 'x01' && ergVon(g)?.avg3 != null);
    const beste = x01.length ? Math.max(...x01.map(g => ergVon(g).avg3)) : null;
    if (x01.length) {
      const schnitt = x01.reduce((a, g) => a + ergVon(g).avg3, 0) / x01.length;
      card.append(el('div', { class: 'herominis', style: 'margin-bottom:10px' },
        mini(fmt(Math.round(schnitt * 10) / 10), L('3-Dart-Ø', '3-Dart Avg')),
        mini(fmt(beste), L('Bestes Spiel', 'Best Match'), true),
        mini(mine.filter(g => ergVon(g)?.won).length + L(' von ', ' of ') + mine.length, L('Siege', 'Wins'))));
    }
    const trainingWert = (g) => g.summary?.hits != null && g.summary?.dartsOnTarget != null ? g.summary.hits + '/' + g.summary.dartsOnTarget
      : g.summary?.darts != null ? g.summary.darts + ' Darts' : g.summary?.score != null ? String(g.summary.score) : '';
    card.append(el('div', { class: 'list' }, ...mine.map(g => {
      const erg = ergVon(g);
      return el('div', { class: 'listitem', style: (g.kind === 'x01' && erg && erg.legs && erg.legs.length ? 'cursor:pointer' : ''), onclick: (g.kind === 'x01' && erg && erg.legs && erg.legs.length) ? () => showReplay(g, erg) : null },
        el('div', { class: 'grow' },
          el('div', { class: 'title', style: 'font-size:15px' }, g.label || g.kind),
          el('div', { style: 'font-size:12px;line-height:1.4;color:#a5aaae' },
            fmtDateTime(g.date) + (g.online ? ' · Online' : ''))),
        g.kind === 'x01' && erg
          ? (erg.won ? el('span', { class: 'badge', style: 'font-size:10px;padding:3px 9px;flex:none' }, L('Sieg', 'Win'))
            : el('span', { class: 'badge', style: 'font-size:10px;padding:3px 9px;flex:none;border-color:rgba(201,67,67,.45) !important;color:#e46a6a !important' }, L('Niederlage', 'Loss')))
          : el('span', { class: 'badge progchip', style: 'font-size:10px;padding:3px 9px;flex:none' }, 'Training'),
        g.kind === 'x01'
          ? el('div', { class: 'num', style: 'font-size:17px;font-weight:800;color:' + (erg?.avg3 != null && erg.avg3 === beste ? '#f4f4f2' : '#f4f4f2') }, fmt(erg?.avg3))
          : el('div', { class: 'num', style: 'font-size:17px;font-weight:800;color:#f4f4f2' }, trainingWert(g)));
    })));
  } else {
    card.append(el('p', { style: ZWEIT }, L('Noch keine Spiele für dieses Profil.', 'No matches for this profile yet.')));
  }

  // A4: SEKTION 8 Formkurve
  const formSpiele = games.filter(g => g.kind === 'x01' && (g.results || []).some(r => r.player === current))
    .slice().sort((a, b) => new Date(a.date) - new Date(b.date)).slice(-20);
  if (formSpiele.length < 2) leer.push([L('Formkurve', 'Form Curve'), L('ab 2 X01-Spielen', 'from 2 X01 matches')]);
  else {
    const kurve = lineChart([{ color: '#f4f4f2', values: formSpiele.map(g => {
      const r = (g.results || []).find(x => x.player === current);
      return r && r.darts > 0 ? Math.round(r.points / r.darts * 300) / 100 : null;
    }) }], { height: 200 });
    // Achsenwerte lesbar: die Grafik wird auf dem Handy auf die halbe Breite skaliert
    kurve.querySelectorAll('text').forEach(t => { t.setAttribute('font-size', 22); t.setAttribute('fill', '#a5aaae'); t.textContent = String(Math.round(Number(t.textContent))); });
    card.append(sect(L('Formkurve', 'Form Curve'), 8), el('div', { style: 'margin-top:8px' }, kurve),
      el('span', { style: ZWEIT }, L('3-Dart-Ø je Spiel, deine letzten ' + formSpiele.length + ' X01-Spiele (ältere links, neueste rechts)', '3-dart avg per match, your last ' + formSpiele.length + ' X01 matches (oldest left, newest right)')));
  }

  // A4: SEKTION 9 Doppel je Feld
  const doppel = {};
  for (const g of games) {
    if (g.kind !== 'x01') continue;
    for (const t of g.boardThrows || []) {
      if (t.p !== current || t.k !== 'double') continue;
      doppel[t.n] = (doppel[t.n] || 0) + 1;
    }
  }
  const eintraege = Object.entries(doppel).sort((a, b) => b[1] - a[1]);
  if (!eintraege.length) leer.push([L('Doppel je Feld', 'Doubles by Bed'), L('mit Dartboard-Eingabe', 'with dartboard input')]);
  else {
    card.append(sect(L('Doppel je Feld', 'Doubles by Bed'), 9));
    const maxHits = eintraege[0][1];
    for (const [n, hits] of eintraege.slice(0, 8)) {
      const pctW = Math.round(hits / maxHits * 100);
      card.append(el('div', { class: 'row', style: 'align-items:center;gap:8px;margin:4px 0' },
        el('span', { style: 'font-weight:900;min-width:30px' }, 'D' + n),
        el('div', { style: 'height:8px;border-radius:4px;background:linear-gradient(90deg,#f4f4f2,#f4f4f2);width:' + pctW + '%;flex:1;min-width:2px' }),
        el('span', { style: 'font-variant-numeric:tabular-nums;' + ZWEIT }, String(hits))));
    }
  }

  // E1: SEKTION 10 Checkout nach Rest
  const rg = stats.ranges || {};
  const rgKeys = ['2-40', '41-80', '81-120', '121-170'];
  const rgDaten = rgKeys.map(k => [k, rg[k] || { h: 0, a: 0 }]).filter(([, d]) => d.a > 0);
  if (!rgDaten.length) leer.push([L('Checkout nach Rest', 'Checkout by Range'), L('mit dem nächsten Spiel', 'with your next match')]);
  else {
    card.append(sect(L('Checkout nach Rest', 'Checkout by Range'), 10));
    const maxA = Math.max(...rgDaten.map(([, d]) => d.a));
    for (const [k, d] of rgDaten) {
      const pctW = Math.round(d.h / d.a * 100);
      card.append(el('div', { class: 'row', style: 'align-items:center;gap:8px;margin:4px 0' },
        el('span', { style: 'font-weight:900;min-width:62px;font-variant-numeric:tabular-nums' }, k),
        el('div', { style: 'height:8px;border-radius:4px;background:linear-gradient(90deg,#f4f4f2,#f4f4f2);width:' + Math.max(2, Math.round(d.a / maxA * 100)) + '%;flex:0 0 auto;min-width:2px' }),
        el('span', { style: 'font-weight:800;min-width:56px;font-variant-numeric:tabular-nums' }, pctW + '%'),
        el('span', { style: 'font-variant-numeric:tabular-nums;' + ZWEIT }, d.h + '/' + d.a)));
    }
    card.append(el('div', { style: ZWEIT + ';margin-top:4px' }, L('Treffer je Rest-Bereich beim Doppel-Versuch, Balkenlänge = Anzahl Versuche.', 'Hits per remaining range on double attempts, bar length = attempts.')));
  }

  if (leer.length) card.append(el('p', { class: 'stats-leer' },
    L('Noch ohne Daten: ', 'No data yet: ') + leer.map(([t, wann]) => t + ' (' + wann + ')').join(', ') + '.'));

  h1.style.margin = '2px 0 10px';
  view.append(kicker, h1, statsTabs(), card);
  animateStatsFx(view);
}

// ===== Episch-Layer: Count-Up der Key-Numbers + Chart Draw-In =====
function animateCountUps(root) {
  const nodes = [...root.querySelectorAll('.hero-num, .heromini .v, #lastmatch .v')];
  for (const n of nodes) {
    const raw = n.textContent.trim();
    if (!/^\d+([.,]\d+)?$/.test(raw)) continue;
    const target = parseFloat(raw.replace(',', '.'));
    const dec = (raw.includes(',') || raw.includes('.')) ? 1 : 0;
    const t0 = performance.now();
    const tick = (t) => {
      const p = Math.min(1, (t - t0) / 800);
      n.textContent = countFormat(target, p, dec);
      if (p < 1) requestAnimationFrame(tick);
      else n.closest('.hero-kpi')?.classList.add('arrived');
    };
    requestAnimationFrame(tick);
  }
}

export function animateStatsFx(view) {
  animateCountUps(view);
  requestAnimationFrame(() => {
    for (const path of view.querySelectorAll('.darkpanel svg path[d]')) {
      try {
        const len = path.getTotalLength();
        if (!len || len > 5000) continue;
        path.style.strokeDasharray = String(len);
        path.style.strokeDashoffset = String(len);
        path.style.transition = 'stroke-dashoffset 1.1s ease-out';
        requestAnimationFrame(() => { path.style.strokeDashoffset = '0'; });
      } catch (e) { /* egal */ }
    }
  });
}

// E6: Match-Replay - Leg-fuer-Leg eines X01-Spiels
function showReplay(g, erg) {
  document.getElementById('replay')?.remove();
  const ov = el('div', { id: 'replay', style: 'position:fixed;inset:0;z-index:90;background:rgba(12,23,18,.94);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);display:flex;align-items:center;justify-content:center;padding:16px' },
    el('div', { style: 'width:100%;max-width:420px;max-height:80vh;overflow:auto;background:#222629;border:1px solid #353a3e;border-radius:20px;padding:20px 16px' },
      el('div', { style: 'display:flex;justify-content:space-between;align-items:baseline;gap:10px' },
        el('h2', { style: 'margin:0;font-size:18px;font-weight:900;color:#f4f4f2' }, g.label || '501'),
        el('span', { style: 'font-size:11px;font-weight:800;letter-spacing:.12em;text-transform:uppercase;color:#a5aaae' }, 'REPLAY')),
      el('div', { style: 'font-size:12px;color:#a7aeb9;margin:2px 0 10px' },
        fmtDateTime(g.date) + (g.online ? ' · Online' : '')),
      el('table', { class: 'ck-tbl', style: 'width:100%;border-collapse:collapse;margin-top:6px' },
        el('thead', {}, el('tr', { class: 'ck-head' },
          el('th', { class: 'ck-name' }, 'Leg'),
          ...g.players.map(pn => el('th', { class: 'ck-name' }, pn)))),
        el('tbody', {},
          ...replayLegZeilen(g, erg))),
      el('button', { class: 'btn', style: 'width:100%;margin-top:14px', onclick: () => ov.remove() }, L('Schließen', 'Close'))));
  document.body.append(ov);
}

function replayLegZeilen(g, erg) {
  const legsNach = new Map();
  const alleLegs = (g.results || []).flatMap(r => r.legs || []);
  for (const l of alleLegs) {
    if (!legsNach.has(l.leg)) legsNach.set(l.leg, []);
    legsNach.get(l.leg).push(l);
  }
  const zeilen = [];
  for (const [legNo, eintrage] of [...legsNach.entries()].sort((a, b) => a[0] - b[0])) {
    zeilen.push(el('tr', { class: 'ck-row' },
      el('td', { class: 'ck-num' }, 'Leg ' + legNo),
      ...g.players.map(pn => {
        const e = eintrage.find(x => (g.results[x.p] || {}).player === pn) || eintrage.find(x => g.players[x.p] === pn);
        const sieg = e && e.won;
        return el('td', { class: 'ck-pts num' + (sieg ? ' on' : '') },
          e ? (e.points + L(' Pkt · ', ' pts · ') + (e.darts > 0 ? fmtDec(Math.round(e.points / e.darts * 300) / 100) : '-') + L(' Ø', ' Avg')) : '-');
      })));
  }
  return zeilen;
}
