import { el, icon, fmt } from '/js/util.js';
import { computePlayerStats, knownPlayers } from '/js/core/stats.js';
import { store, navigate } from '/js/app.js';

export function renderHome(view) {
  view.className = 'view view-home';
  view.innerHTML = '';

  view.append(el('div', { class: 'home-head' }, el('h1', {}, 'DartPro'), el('span', {}, 'Dein Spieltag')));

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
        el('span', {}, '3-Dart-Ø 7T')),
      el('button', { class: 'tile kpi', onclick: () => navigate('#/stats') },
        el('b', {}, statsAll.bestVisit != null ? statsAll.bestVisit : '-'),
        el('span', {}, 'Beste Aufnahme')),
      el('button', { class: 'tile kpi', onclick: () => navigate('#/stats') },
        el('b', {}, statsAll.counts ? (statsAll.counts.c180 || 0) : 0),
        el('span', {}, '180er'))
    );
    view.append(kpiRow);
  }

  if (!games.length) {
    view.append(el('div', { class: 'home-empty' }, 'Noch keine Spiele. Starte dein erstes.'));
  }

  if (store.state.session) {
    view.append(el('button', { class: 'tile resume', onclick: () => navigate('#/play') },
      el('span', {}, 'Laufendes Spiel'),
      el('b', {}, 'Fortsetzen')));
  }

  view.append(el('button', { class: 'tile big', onclick: () => navigate('#/play') },
    dartSvg(),
    el('b', {}, 'Neues Spiel'),
    el('span', {}, 'Auflegen, tippen, fertig')));

  const mkTile = (ic, label, hash) =>
    el('button', { class: 'tile', onclick: () => navigate(hash) },
      icon(ic),
      el('span', {}, label));

  view.append(el('div', { class: 'tile-grid' },
    mkTile('i-bolt', 'Training', '#/training'),
    mkTile('i-chart', 'Statistik', '#/stats'),
    mkTile('i-users', 'Netzwerk', '#/online'),
    mkTile('i-gear', 'Profil', '#/profile')));
}

function dartSvg() {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('class', 'dart-svg');
  s.setAttribute('viewBox', '0 0 96 96');
  s.innerHTML = `<circle cx="48" cy="48" r="44" fill="none" stroke="#33503d" stroke-width="3"/>
<circle cx="48" cy="48" r="38" fill="none" stroke="#c9ab72" stroke-width="2.5"/>
<path d="M81.3 61.8 A36 36 0 0 1 61.8 81.3 L52.6 59.1 A12 12 0 0 0 59.1 52.6 Z" fill="rgba(226,199,143,.12)"/>
<path d="M34.2 81.3 A36 36 0 0 1 14.7 61.8 L36.9 52.6 A12 12 0 0 0 43.4 59.1 Z" fill="#12211a"/>
<path d="M14.7 34.2 A36 36 0 0 1 34.2 14.7 L43.4 36.9 A12 12 0 0 0 36.9 43.4 Z" fill="rgba(226,199,143,.12)"/>
<path d="M61.8 14.7 A36 36 0 0 1 81.3 34.2 L59.1 43.4 A12 12 0 0 0 52.6 36.9 Z" fill="#12211a"/>
<circle cx="48" cy="48" r="26" fill="none" stroke="#c9ab72" stroke-width="1.5" stroke-dasharray="2 4"/>
<circle cx="48" cy="48" r="7" fill="#0c1712" stroke="#c9ab72" stroke-width="1.5"/>
<circle cx="48" cy="48" r="3" fill="#c9ab72"/>
<circle cx="48" cy="26" r="2.5" fill="#e2c78f"/>
<circle cx="62" cy="34" r="2.5" fill="#e2c78f"/>`;
  return s;
}
