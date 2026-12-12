import { el, icon, fmt } from '/js/util.js';
import { isStore } from '/js/store.js';
import { computePlayerStats, knownPlayers } from '/js/core/stats.js';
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
    el('h1', {}, 'DartPro'),
    el('span', {}, L('Dein Spieltag', 'Your Matchday')),
    langSwitch
  ));

  const games = store.state.games.filter(g => !g.online || g.synced !== false);
  const players = knownPlayers(games);
  const cur = store.state.statsPlayer || (players[0] && players[0].player);

  if (games.length && cur) {
    const now = Date.now();
    const recent = games.filter(g => new Date(g.date).getTime() >= now - 7 * 864e5);
    const statsRecent = computePlayerStats(recent, cur);
    const statsAll = computePlayerStats(games, cur);
    const kpiRow = el('div', { class: 'kpi-row' },
      el('button', { class: 'tile kpi gold', onclick: () => navigate('#/stats') },
        el('b', {}, fmt(statsRecent.avg3, 1)),
        el('span', {}, L('Ø 7 Tage', '7-Day Avg'))),
      el('button', { class: 'tile kpi', onclick: () => navigate('#/stats') },
        el('b', {}, statsAll.bestVisit != null ? statsAll.bestVisit : '-'),
        el('span', {}, L('Beste Aufnahme', 'Best Visit'))),
      el('button', { class: 'tile kpi', onclick: () => navigate('#/stats') },
        el('b', {}, statsAll.counts ? (statsAll.counts.c180 || 0) : 0),
        el('span', {}, L('180er', '180s')))
    );
    view.append(kpiRow);
  }

  if (!games.length) {
    view.append(el('div', { class: 'home-empty' }, L('Noch keine Spiele. Starte dein erstes.', 'No matches yet. Start your first game.')));
  }

  if (store.state.session) {
    view.append(el('button', { class: 'tile resume', onclick: () => navigate('#/play') },
      el('span', {}, L('Laufendes Spiel', 'Active Match')),
      el('b', {}, L('Fortsetzen', 'Resume'))));
  }

  // KAY 12.12.: laeuft schon ein Spiel, kommt man ueber "neu" ins Setup, ohne es zu beenden.
  view.append(el('button', { class: 'tile big', onclick: () => navigate(store.state.session ? '#/play/neu' : '#/play') },
    dartSvg(),
    el('b', {}, L('Neues Spiel', 'New Match'))));

  const mkTile = (ic, label, sub, hash) =>
    el('button', { class: 'tile', onclick: () => navigate(hash) },
      icon(ic),
      el('div', { class: 'tile-meta' },
        el('span', {}, label),
        sub ? el('small', { class: 'tile-sub' }, sub) : ''));

  const friends = store.state.friends || [];
  const stAll = (games.length && cur) ? computePlayerStats(games, cur) : null;
  view.append(el('div', { class: 'tile-grid' },
    mkTile('i-bolt', L('Training', 'Training'), L('Wochenplan mit Drills', 'Weekly plan & drills'), '#/training'),
    mkTile('i-chart', L('Statistik', 'Stats'), stAll && stAll.avg3 != null ? L('Ø ', 'Avg ') + fmt(stAll.avg3, 1) : L('Noch keine Spiele', 'No matches yet'), '#/stats'),
    ...(isStore() ? [] : [mkTile('i-users', L('Netzwerk', 'Online'), friends.length === 0 ? L('Noch keine Freunde', 'No friends yet') : friends.length === 1 ? L('1 Freund', '1 friend') : friends.length + L(' Freunde', ' friends'), '#/online')]),
    mkTile('i-gear', L('Profil', 'Profile'), isStore() ? L('Design, Caller, Rechtliches', 'Theme, Caller, Legal') : L('Design, Caller, Kamera', 'Theme, Caller, Camera'), '#/profile')));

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
    nums += `<text x="${nx}" y="${ny}" text-anchor="middle" dominant-baseline="central" font-size="5.6" font-weight="800" fill="${n === 20 ? "#fae4b4" : "#d8bc80"}" font-family="system-ui,sans-serif">${n}</text>`;
  });
  return el("div", { class: "dartb", html: `<svg viewBox="-6 -6 108 108"><circle cx="48" cy="48" r="52.5" fill="#101722" stroke="#ffc247" stroke-width="1.4"/>${segs}<circle cx="48" cy="48" r="5.2" fill="#1f7d47"/><circle cx="48" cy="48" r="2.4" fill="#c83e2b"/>${nums}</svg>` });
}
