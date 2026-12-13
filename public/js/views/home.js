import { el, icon, fmt, uid } from '/js/util.js';
import { openGames } from '/js/core/multisession.js';
import { isStore } from '/js/store.js';
import { computePlayerStats, knownPlayers } from '/js/core/stats.js';
import { analysePlayer } from '/js/core/analysis.js';
import { buildWeeklyPlan } from '/js/core/benchmarks.js';
import { store, navigate, rerender } from '/js/app.js';
import { L, getLang, setLang } from '/js/core/i18n.js';

export function renderHome(view) {
  view.className = 'view view-home';
  view.innerHTML = '';

  const curLang = getLang();
  const langBtn = (code, label) => el('button', {
    class: 'lang-pill-btn' + (curLang === code ? ' on' : ''),
    type: 'button',
    'aria-pressed': curLang === code ? 'true' : 'false',
    onclick: () => { if (getLang() !== code) { setLang(code); rerender(); } }
  }, label);
  const langSwitch = el('div', { class: 'lang-pill', role: 'group', 'aria-label': L('Sprache', 'Language') },
    langBtn('de', 'DE'),
    langBtn('en', 'EN')
  );

  view.append(el('div', { class: 'home-head' },
    el('div', { class: 'home-title' },
      el('p', { class: 'kicker' }, L('Dein Spieltag', 'Your Matchday')),
      el('h1', { class: 'display' }, 'Dart', el('span', { class: 'brand-red' }, 'Pro'))),
    langSwitch
  ));

  const games = store.state.games.filter(g => !g.online || g.synced !== false);
  const players = knownPlayers(games);
  const cur = store.state.statsPlayer || (players[0] && players[0].player);

  // KAY 12.12. (10/10): klare Hierarchie. 1 goldene Hauptaktion, echte Zahlen, Menue als ruhige Liste.
  if (store.state.session) {
    const se = store.state.session;
    const ss = se.state || {};
    const restTxt = (se.type === 'x01' && ss.leg && ss.players)
      ? ss.players.map((p, i) => p.name + ' ' + ss.leg.remaining[i]).join(' · ')
      : (se.type === 'training' ? L('Training läuft', 'Training in progress') : L('Spiel läuft', 'Match in progress'));
    view.append(el('button', { class: 'home-resume', onclick: () => navigate(se.type === 'training' ? '#/training' : '#/play') },
      el('span', { class: 'hr-dot' }),
      el('span', { class: 'hr-text' },
        el('small', {}, L('Laufendes Spiel', 'Active Match')),
        el('b', { class: 'num' }, restTxt)),
      el('span', { class: 'hr-go' }, L('Fortsetzen', 'Resume'))));
  }

  // Geparkte Spiele (ohne aktives) ebenfalls oben anbieten
  if (!store.state.session) {
    let parked = [];
    try { parked = openGames(store.state, uid).filter(g => !g.active); } catch (e) { parked = []; }
    if (parked.length) {
      const g = parked[0];
      view.append(el('button', { class: 'home-resume', onclick: () => navigate('#/play') },
        el('span', { class: 'hr-dot' }),
        el('span', { class: 'hr-text' },
          el('small', {}, parked.length === 1 ? L('Offenes Spiel', 'Open match') : parked.length + L(' offene Spiele', ' open matches')),
          el('b', { class: 'num' }, [(g.players || []).join(' vs ') || L('Solo', 'Solo'), g.typeLabel, g.score].filter(Boolean).join(' · '))),
        el('span', { class: 'hr-go' }, L('Ansehen', 'View'))));
    }
  }

  view.append(el('button', { class: 'home-hero', onclick: () => navigate(store.state.session ? '#/play/neu' : '#/play') },
    dartSvg(),
    el('span', { class: 'hh-text' },
      el('b', {}, L('Neues Spiel', 'New Match')),
      el('small', {}, L('X01, Cricket und mehr', 'X01, Cricket and more'))),
    el('span', { class: 'hh-arrow', 'aria-hidden': 'true' }, '›')));

  const stAll = (games.length && cur) ? computePlayerStats(games, cur) : null;
  if (stAll) {
    const now = Date.now();
    const recent = games.filter(g => new Date(g.date).getTime() >= now - 7 * 864e5);
    const statsRecent = computePlayerStats(recent, cur);
    const kpi = (val, label, gold) => el('button', { class: 'home-kpi' + (gold ? ' gold' : ''), onclick: () => navigate('#/stats') },
      el('b', { class: 'num' }, val), el('span', {}, label));
    // KAY 13.12.: Schnitt-Karte mit Formkurve (letzte Spiele) als Blickfang statt drei gleicher Kacheln
    const prevWeek = games.filter(g => { const t = new Date(g.date).getTime(); return t < now - 7 * 864e5 && t >= now - 14 * 864e5; });
    const statsPrev = prevWeek.length ? computePlayerStats(prevWeek, cur) : null;
    const serie = games.slice().sort((a, b) => new Date(a.date) - new Date(b.date))
      .map(g => { try { return computePlayerStats([g], cur).avg3; } catch (e) { return null; } })
      .filter(v => v != null).slice(-10);
    const shown = statsRecent.avg3 != null ? statsRecent.avg3 : stAll.avg3;
    const delta = statsRecent.avg3 != null && statsPrev && statsPrev.avg3 != null ? statsRecent.avg3 - statsPrev.avg3 : null;
    view.append(el('button', { class: 'home-trend', onclick: () => navigate('#/stats') },
      el('span', { class: 'ht-txt' },
        el('small', {}, statsRecent.avg3 != null ? L('Dein Schnitt · 7 Tage', 'Your average · 7 days') : L('Dein Schnitt', 'Your average')),
        el('b', { class: 'num' }, shown != null ? fmt(shown, 1) : '–'),
        delta != null && Math.abs(delta) >= 0.05
          ? el('span', { class: 'ht-delta ' + (delta > 0 ? 'up' : 'down') }, (delta > 0 ? '▲ ' : '▼ ') + fmt(Math.abs(delta), 1) + L(' zur Vorwoche', ' vs last week'))
          : el('span', { class: 'ht-delta' }, L('Ø pro 3 Darts', '3-dart average'))),
      formBars(serie, shown, statsRecent.avg3 != null)));
    view.append(el('div', { class: 'home-kpis' },
      kpi(stAll.bestVisit != null ? String(stAll.bestVisit) : '–', L('Beste Aufnahme', 'Best visit')),
      kpi(String(stAll.counts ? (stAll.counts.c180 || 0) : 0), L('180er', '180s')),
      kpi(String(games.filter(g => (g.players || []).includes(cur)).length), L('Spiele', 'Matches'))));

    const last = games.slice().sort((a, b) => new Date(b.date) - new Date(a.date))[0];
    if (last) {
      const ls = computePlayerStats([last], cur);
      const d = new Date(last.date);
      const when = isNaN(d) ? '' : d.toLocaleDateString(getLang() === 'en' ? 'en-GB' : 'de-DE', { day: '2-digit', month: '2-digit' });
      const kindLbl = last.label || (last.kind ? last.kind.charAt(0).toUpperCase() + last.kind.slice(1) : '');
      const who = (last.players || []).filter(n => n !== cur);
      view.append(el('button', { class: 'home-last', onclick: () => navigate('#/stats') },
        el('span', { class: 'hl-meta' },
          el('small', {}, L('Letztes Spiel', 'Last match') + (when ? ' · ' + when : '')),
          el('b', {}, [kindLbl, who.length ? L('gegen ', 'vs ') + who.join(', ') : L('Solo', 'Solo')].filter(Boolean).join(' · '))),
        el('span', { class: 'hl-val num' }, ls.avg3 != null ? fmt(ls.avg3, 1) : '–', el('small', {}, 'Ø'))));
    }
  } else {
    view.append(el('p', { class: 'home-empty' }, L('Noch keine Spiele. Dein erstes Match legt hier deine Zahlen an.', 'No matches yet. Your first match fills this screen with your numbers.')));
  }

  // KAY 12.12.: naechster Drill aus dem echten Wochenplan (aus deinen Schwaechen), direkt anspringbar
  try {
    const me = store.state.activeProfile || cur;
    const plan = buildWeeklyPlan(analysePlayer(computePlayerStats(games, me)));
    const next = plan[0];
    if (next) {
      view.append(el('button', { class: 'home-drill', onclick: () => navigate('#/training') },
        el('span', { class: 'hd-text' },
          el('small', {}, L('Dein nächster Drill', 'Your next drill')),
          el('b', {}, next.title),
          next.pass ? el('span', { class: 'hd-goal' }, L('Ziel: ', 'Target: ') + next.pass) : ''),
        el('span', { class: 'hd-go' }, L('Zum Plan', 'Open plan'))));
    }
  } catch (e) { /* ohne Plan keine Karte */ }

  const friends = store.state.friends || [];
  const row = (ic, label, sub, hash) => el('button', { class: 'home-row', onclick: () => navigate(hash) },
    icon(ic),
    el('span', { class: 'hrw-text' }, el('b', {}, label), sub ? el('small', {}, sub) : ''),
    el('span', { class: 'hrw-chev', 'aria-hidden': 'true' }, '›'));
  view.append(el('div', { class: 'home-menu' },
    row('i-bolt', L('Training', 'Training'), L('Wochenplan und Drills', 'Weekly plan and drills'), '#/training'),
    row('i-chart', L('Statistik', 'Stats'), stAll && stAll.avg3 != null ? L('Gesamt-Ø ', 'Overall avg ') + fmt(stAll.avg3, 1) : L('Noch keine Spiele', 'No matches yet'), '#/stats'),
    ...(isStore() ? [] : [row('i-users', L('Netzwerk', 'Online'), friends.length === 0 ? L('Noch keine Freunde', 'No friends yet') : friends.length === 1 ? L('1 Freund', '1 friend') : friends.length + L(' Freunde', ' friends'), '#/online')]),
    row('i-gear', L('Profil', 'Profile'), isStore() ? L('Caller, Sprache, Rechtliches', 'Caller, language, legal') : L('Caller, Kamera, Sprache', 'Caller, camera, language'), '#/profile')));

  if (!localStorage.getItem('dartpro-onboarded')) {
    import('./onboarding.js').then(m => m.showOnboarding());
  }
}

function dartSvg() {
  const ORDER = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];
  const rad = (d) => ((d - 90) * Math.PI) / 180;
  const pt = (r, d) => [+(48 + r * Math.cos(rad(d))).toFixed(2), +(48 + r * Math.sin(rad(d))).toFixed(2)];
  const w = (r0, r1, a, b) => {
    const [x0, y0] = pt(r1, a), [x1, y1] = pt(r1, b), [x2, y2] = pt(r0, b), [x3, y3] = pt(r0, a);
    return `M${x0} ${y0}A${r1} ${r1} 0 0 1 ${x1} ${y1}L${x2} ${y2}A${r0} ${r0} 0 0 0 ${x3} ${y3}Z`;
  };
  let segs = "", nums = "";
  ORDER.forEach((n, i) => {
    const a = i * 18 - 9, b = a + 18, even = i % 2 === 0;
    const body = even ? "#151a16" : "#f0e6ce", ring = even ? "#c83e2b" : "#1f7d47";
    segs += `<path d="${w(5.2, 23, a, b)}" fill="${body}"/><path d="${w(23, 26.5, a, b)}" fill="${ring}"/><path d="${w(26.5, 37.5, a, b)}" fill="${body}"/><path d="${w(37.5, 41.2, a, b)}" fill="${ring}"/>`;
    const [nx, ny] = pt(46.2, i * 18);
    nums += `<text x="${nx}" y="${ny}" text-anchor="middle" dominant-baseline="central" font-size="5.6" font-weight="800" fill="${n === 20 ? "#ffffff" : "#d6d8da"}" font-family="system-ui,sans-serif">${n}</text>`;
  });
  return el("div", { class: "dartb", html: `<svg viewBox="-6 -6 108 108"><circle cx="48" cy="48" r="52.5" fill="#141719" stroke="#f4f4f2" stroke-width="1.4"/>${segs}<circle cx="48" cy="48" r="5.2" fill="#1f7d47"/><circle cx="48" cy="48" r="2.4" fill="#c83e2b"/>${nums}</svg>` });
}

// Formkurve: 3-Dart-Schnitt der letzten Spiele als feine Linie mit Flaeche, letzter Punkt rot
// 13.12.: Formkurve als ruhige Balkenreihe (vorher zackige Linie mit roter Flaeche).
// Nur echte Spiele (keine leeren Plaetze), neuestes Spiel rechts und weiss, gestrichelte Linie = der Schnitt aus der Zahl darueber.
function formBars(vals, avg, istWoche) {
  const box = el('span', { class: 'ht-form' });
  const n = (vals || []).length;
  if (n < 3) {
    const fehlt = 3 - n;
    box.classList.add('leer');
    box.append(el('span', { class: 'ht-cap' }, fehlt === 1
      ? L('Noch 1 Spiel, dann siehst du hier deine Form.', '1 more match and your form shows up here.')
      : L('Noch ' + fehlt + ' Spiele, dann siehst du hier deine Form.', fehlt + ' more matches and your form shows up here.')));
    return box;
  }
  const hi = Math.max(...vals, avg || 0) || 1;
  const bars = el('span', { class: 'ht-bars', role: 'img', 'aria-label': L('3-Dart-Ø der letzten ' + n + ' Spiele', '3-dart average of the last ' + n + ' matches') });
  bars.style.gridTemplateColumns = 'repeat(' + n + ', minmax(0, 1fr))';
  const HOEHE = 64; // Balkenflaeche in px, der Wert steht unten im Balken
  vals.forEach((v, i) => bars.append(el('span', { class: 'ht-col' + (i === n - 1 ? ' neu' : '') },
    el('small', { class: 'num' }, String(Math.round(v))),
    el('i', { class: 'ht-bar', style: 'height:' + Math.max(24, Math.round(v / hi * HOEHE)) + 'px' }))));
  if (avg != null) bars.append(el('i', { class: 'ht-avg', style: 'bottom:' + Math.min(HOEHE, Math.round(avg / hi * HOEHE)) + 'px' }));
  box.append(bars, el('span', { class: 'ht-cap' },
    el('span', {}, L('3-Dart-Ø deiner letzten ' + n + ' Spiele', '3-dart avg, last ' + n + ' matches')),
    avg != null ? el('span', { class: 'ht-cap-avg' }, el('i', {}), istWoche ? L('7-Tage-Schnitt', '7-day average') : L('Schnitt', 'Average')) : ''));
  return box;
}
