// Direktvergleich mit Freunden (Privat: Online-Freunde via Server + lokale Spieler;
// Play Store: lokale Spieler & Kumpels vom selben Gerät, 100 % offline).

import { hitCompare } from '/js/views/matchstats-ui.js';
import { el, icon, pct } from '/js/util.js';
import { fmt } from '/js/core/weeks.js';
import { L, fmtDec, fmtDateMed } from '/js/core/i18n.js';
import { isStore } from '/js/store.js';
import { api, getAuth } from '/js/api.js';
import { store, rerender } from '/js/app.js';
import {
  normName,
  canonicalGameId,
  accountAliases,
  computeMultiStats,
  compactStats,
  computeHeadToHead,
  buildComparisonRows
} from '/js/core/compare.js';

let serverCache = null;
let serverFetchedAt = 0;
let serverLoading = false;
let serverError = null;

const MERGED = '@alle-profile';
const authName0 = (() => { try { return getAuth()?.name || null; } catch { return null; } })();

export function getCachedFriendCompare() {
  return serverCache || store.state.friendCompare || null;
}

export async function refreshFriendCompare(force = false) {
  if (isStore() || !getAuth()) return null;
  if (serverLoading) return getCachedFriendCompare();
  const age = Date.now() - serverFetchedAt;
  if (!force && serverCache && age < 15000) return serverCache;
  serverLoading = true;
  serverError = null;
  try {
    // Interne Auswahl "Alle Profile" nie als Name schicken
    const meName = store.state.statsPlayer === MERGED ? '' : store.state.statsPlayer;
    const data = await api.compareFriends(meName);
    serverCache = data;
    serverFetchedAt = Date.now();
    store.state.friendCompare = data;
    store.save();
    return data;
  } catch (e) {
    serverError = e.message || L('Netzwerk nicht erreichbar', 'Network unreachable');
    return getCachedFriendCompare();
  } finally {
    serverLoading = false;
  }
}

function fmtRowVal(num, unit) {
  if (num == null || Number.isNaN(num)) return '-';
  if (unit === 'pct') return Math.round(num) + '%';
  if (unit === 'dec') return fmt(num);
  return String(num);
}

function fmtDiff(diff, unit, invert) {
  if (diff == null || Number.isNaN(diff) || diff === 0) return null;
  // Positives Vorzeichen aus Sicht von Spieler A
  const sign = diff > 0 ? '+' : '-';
  const abs = Math.abs(diff);
  const val = unit === 'pct' ? Math.round(abs) + '%' : (unit === 'dec' ? fmtDec(abs.toFixed(1)) : String(Math.round(abs)));
  const goodForA = invert ? diff < 0 : diff > 0;
  return { text: sign + val, goodForA };
}

function findLocalGame(games, id) {
  const cid = String(id || '').replace(/:\d+$/, '');
  return (games || []).find(g => canonicalGameId(g) === cid) || null;
}

// Baut die vereinigte Liste aller wählbaren Gegner: Online-Freunde zuerst, dann lokale Spieler.
export function buildOpponentList(games, players, serverData, selfAliases) {
  const selfSet = new Set((selfAliases || []).map(normName));
  const out = [];
  const seen = new Set();

  if (!isStore() && serverData && Array.isArray(serverData.friends)) {
    for (const f of serverData.friends) {
      const k = normName(f.name);
      if (!k || seen.has(k) || selfSet.has(k)) continue;
      seen.add(k);
      out.push({
        key: k,
        name: f.name,
        online: true,
        serverFriend: f,
        aliases: f.aliases?.length ? f.aliases : [f.name],
        gamesCount: f.stats?.games || 0,
        h2hCount: f.h2h?.games || 0
      });
    }
  }
  // Bekannte Online-Freunde aus store.state.friends (falls Server noch lädt/offline)
  if (!isStore() && Array.isArray(store.state.friends)) {
    for (const f of store.state.friends) {
      const k = normName(f.name);
      if (!k || seen.has(k) || selfSet.has(k)) continue;
      seen.add(k);
      out.push({
        key: k,
        name: f.name,
        online: true,
        serverFriend: null,
        aliases: [f.name],
        gamesCount: 0,
        h2hCount: 0
      });
    }
  }
  // Lokale Spieler aus gespeicherten Spielen
  for (const p of players || []) {
    const k = normName(p.player);
    if (!k || seen.has(k) || selfSet.has(k)) continue;
    seen.add(k);
    out.push({
      key: k,
      name: p.player,
      online: false,
      serverFriend: null,
      aliases: [p.player],
      gamesCount: p.games || 0,
      h2hCount: 0
    });
  }
  return out;
}

export function renderCompareTab(view, { games, players, targetOpponent, showReplay }) {
  const loggedIn = !isStore() && !!getAuth();
  const serverData = loggedIn ? getCachedFriendCompare() : null;

  // Im Hintergrund aktuelle Server-Stats der Freunde ziehen (einmal pro 15s)
  if (loggedIn && (!serverCache || Date.now() - serverFetchedAt > 15000) && !serverLoading) {
    refreshFriendCompare(false).then(fresh => {
      if (fresh && location.hash.startsWith('#/stats/compare')) rerender();
    });
  }

  // Spieler A bestimmen: bei eingeloggtem Konto alle eigenen Aliases (z.B. Raiserhead + Kay)
  const localNames = (players || []).map(p => p.player);
  const friendNames = (serverData?.friends || store.state.friends || []).map(f => f.name);
  // "Alle Profile" (Tab Meine Statistik) ist kein Spielername: dann den Konto-Namen nehmen.
  const defaultSelf = (!store.state.statsPlayer || store.state.statsPlayer === MERGED)
    ? (serverData?.me?.name || authName0 || localNames[0] || L('Du', 'You'))
    : store.state.statsPlayer;
  const authName = getAuth()?.name || serverData?.me?.name || null;

  const autoAliases = loggedIn
    ? (serverData?.me?.aliases?.length
        ? serverData.me.aliases
        : [...new Set([...accountAliases(games, authName || defaultSelf, friendNames), defaultSelf].map(n => String(n || '').trim()).filter(Boolean))])
    : [defaultSelf];

  // Wenn man lokal mehrere Profile hat (z.B. Store-App), kann Spieler A frei gewechselt werden.
  const canPickSelf = localNames.length >= 2;
  let selfName = defaultSelf;
  if (loggedIn && serverData?.me?.aliases?.length && autoAliases.some(a => normName(a) === normName(defaultSelf))) {
    // Anzeige-Name bleibt vertraut (z.B. "Kay"), Aliases vereinen Kay + Raiserhead
    selfName = defaultSelf;
  }

  const selfAliases = loggedIn && autoAliases.some(a => normName(a) === normName(selfName))
    ? autoAliases
    : [selfName];

  const opponents = buildOpponentList(games, players, serverData, selfAliases);
  const card = el('div', { class: 'setup-card cmp-card' });

  // Leerzustand: noch kein Gegner im Verlauf und keine Online-Freunde
  if (!opponents.length) {
    const ic = icon('i-users');
    ic.style.cssText = 'width:44px;height:44px;color:#f4f4f2;flex:none';
    card.append(
      el('div', { style: 'text-align:center;padding:24px 8px 10px' },
        ic,
        el('div', { class: 'cmp-empty-h' },
          L('Noch kein Gegner zum Vergleichen', 'No opponent to compare yet')),
        el('p', { class: 'cmp-muted', style: 'max-width:320px;margin:0 auto 18px' },
          isStore()
            ? L('Spiel eine Partie zu zweit am selben Gerät. Danach vergleicht DartPro automatisch Average, Doppel, Checkouts und alle direkten Duelle.',
                'Play a 2-player match on this device. DartPro will automatically compare averages, doubles, checkouts, and all head-to-head matches.')
            : L('Spiel eine Partie zu zweit oder füge Freunde unter Netzwerk hinzu. Dann vergleichst du hier alle Kennzahlen und Duelle direkt.',
                'Play a 2-player match or add friends under Online. You can then compare all stats and head-to-head matches right here.')),
        el('div', { style: 'display:flex;flex-direction:column;gap:8px;max-width:280px;margin:0 auto' },
          el('button', { class: 'btn primary wide', onclick: () => { location.hash = '#/play'; } },
            L('Spiel zu zweit starten', 'Start 2-Player Match')),
          ...(!isStore() ? [el('button', { class: 'btn ghost wide', onclick: () => { location.hash = '#/online'; } },
            L('Freunde im Netzwerk', 'Online Friends'))] : [])
        )
      )
    );
    view.append(card);
    return;
  }

  // Gewählten Gegner auflösen (URL-Ziel > gespeicherte Wahl > erster Gegner)
  let chosen = null;
  if (targetOpponent) {
    const tk = normName(decodeURIComponent(targetOpponent));
    chosen = opponents.find(o => o.key === tk) || null;
  }
  if (!chosen && store.state.statsCompare) {
    const sk = normName(store.state.statsCompare);
    chosen = opponents.find(o => o.key === sk) || null;
  }
  if (!chosen) chosen = opponents[0];
  store.state.statsCompare = chosen.name;

  // Modus: 'all' (Alle Spiele) oder 'duel' (Nur direkte Duelle)
  const mode = store.state.statsCompareMode === 'duel' ? 'duel' : 'all';

  // Stats A, Stats B und Head-to-Head zusammenführen
  const useServerPair = !!(chosen.online && chosen.serverFriend && serverData?.me?.stats && autoAliases.some(a => normName(a) === normName(selfName)));
  const localStatsA = compactStats(computeMultiStats(games, selfAliases));
  const localStatsB = compactStats(computeMultiStats(games, chosen.aliases));
  const localH2H = computeHeadToHead(games, selfAliases, chosen.aliases, { includeRaw: true, maxMatches: 15 });

  // Bei Online-Freund: Server-Stats enthalten auch seine eigenen Spiele von seinem Handy!
  const statsA = useServerPair && (serverData.me.stats.games >= localStatsA.games)
    ? serverData.me.stats
    : localStatsA;
  const statsB = useServerPair
    ? chosen.serverFriend.stats
    : localStatsB;

  // Head-to-Head: Server-H2H nehmen wenn vollständiger, aber lokale Spiele-Objekte für Replay verknüpfen
  const srvH2H = useServerPair ? chosen.serverFriend.h2h : null;
  let h2h = localH2H;
  if (srvH2H && srvH2H.games >= localH2H.games) {
    h2h = {
      ...srvH2H,
      matches: (srvH2H.matches || []).map(m => ({ ...m, game: findLocalGame(games, m.id) }))
    };
  }

  const effectiveMode = (mode === 'duel' && h2h.games > 0) ? 'duel' : 'all';
  const shownA = effectiveMode === 'duel' ? h2h.statsA : statsA;
  const shownB = effectiveMode === 'duel' ? h2h.statsB : statsB;
  const cmp = buildComparisonRows(shownA, shownB);

  // --- 1. Gegner-Auswahlleiste (Chips) + Sync-Refresh ---
  const chipRow = el('div', { class: 'cmp-chips', role: 'listbox', 'aria-label': L('Freund wählen', 'Choose friend') },
    ...opponents.map(o => el('button', {
      type: 'button',
      class: 'cmp-chip' + (o.key === chosen.key ? ' on' : ''),
      'aria-selected': String(o.key === chosen.key),
      onclick: () => {
        store.state.statsCompare = o.name;
        store.save();
        location.hash = '#/stats/compare/' + encodeURIComponent(o.name);
        rerender();
      }
    },
    o.online ? el('span', { class: 'cmp-dot', title: L('Online-Freund', 'Online friend') }) : '',
    o.name))
  );

  const headRow = el('div', { class: 'cmp-toprow' },
    el('div', { class: 'kicker', style: 'margin:0' }, L('Vergleich mit', 'Compare with')),
    ...(loggedIn ? [el('button', { type: 'button', disabled: serverLoading,
      type: 'button',
      class: 'cmp-refresh',
      title: L('Freunde-Stats aktualisieren', 'Refresh friend stats'),
      onclick: async () => { await refreshFriendCompare(true); rerender(); }
    }, L('Aktualisieren', 'Refresh'))] : [])
  );
  card.append(headRow, chipRow);

  if (canPickSelf && !useServerPair) {
    const PILL = 'appearance:none;-webkit-appearance:none;min-height:36px;padding:0 32px 0 12px;border-radius:9px;background:#292d30 url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' width=\'12\' height=\'8\' viewBox=\'0 0 14 9\'%3E%3Cpath d=\'M1 1l6 6 6-6\' fill=\'none\' stroke=\'%23a5aaae\' stroke-width=\'2\' stroke-linecap=\'round\' stroke-linejoin=\'round\'/%3E%3C/svg%3E") no-repeat right 10px center;color:#f4f4f2;border:1px solid #43494e;font-weight:700;font-size:13px';
    const selfSel = el('select', {
      'aria-label': L('Eigener Spieler', 'Your player'),
      style: PILL,
      onchange: (e) => { store.state.statsPlayer = e.target.value; store.save(); rerender(); }
    }, ...localNames.map(n => el('option', { value: n, selected: n === selfName ? '' : null }, n)));
    card.append(el('div', { class: 'cmp-selfrow' },
      el('span', { class: 'cmp-muted' }, L('Dein Profil', 'Your profile')),
      selfSel));
  }

  // --- 2. VS-Hero-Box ---
  const aliasNote = selfAliases.length > 1
    ? L('inkl. ', 'incl. ') + selfAliases.join(' + ')
    : null;
  const subA = (statsA.avg3 != null ? 'Ø ' + fmt(statsA.avg3) + ' · ' : '') + statsA.games + (statsA.games === 1 ? L(' Spiel', ' game') : L(' Spiele', ' games'));
  const subB = (statsB.avg3 != null ? 'Ø ' + fmt(statsB.avg3) + ' · ' : '') + statsB.games + (statsB.games === 1 ? L(' Spiel', ' game') : L(' Spiele', ' games'));

  const heroScore = h2h.games > 0
    ? el('div', { class: 'cmp-vs-mid' },
        el('div', { class: 'cmp-score num' }, `${h2h.winsA} : ${h2h.winsB}`),
        el('div', { class: 'cmp-score-lbl' }, L('Siege', 'Wins')),
        el('div', { class: 'cmp-legs num' }, `${L('Legs', 'Legs')} ${h2h.legsA}:${h2h.legsB}`))
    : el('div', { class: 'cmp-vs-mid' },
        el('div', { class: 'cmp-score num' }, 'VS'),
        el('div', { class: 'cmp-score-lbl' }, L('Gesamt', 'Overall')));

  const leadText = cmp.scoredTotal === 0
    ? L('Noch zu wenig Daten für einen Vergleich', 'Not enough data to compare yet')
    : cmp.scoreA > cmp.scoreB
      ? L(`${selfName} führt in ${cmp.scoreA} von ${cmp.scoredTotal} Werten`, `${selfName} leads in ${cmp.scoreA} of ${cmp.scoredTotal} stats`)
      : cmp.scoreB > cmp.scoreA
        ? L(`${chosen.name} führt in ${cmp.scoreB} von ${cmp.scoredTotal} Werten`, `${chosen.name} leads in ${cmp.scoreB} of ${cmp.scoredTotal} stats`)
        : L(`Gleichstand (${cmp.scoreA} : ${cmp.scoreB} Kategorien)`, `Tied (${cmp.scoreA} : ${cmp.scoreB} categories)`);

  const leadPctA = cmp.scoredTotal > 0 ? Math.round((cmp.scoreA / cmp.scoredTotal) * 100) : 50;
  const leadPctB = cmp.scoredTotal > 0 ? Math.round((cmp.scoreB / cmp.scoredTotal) * 100) : 50;

  card.append(
    el('div', { class: 'cmp-hero' },
      el('div', { class: 'cmp-vs-grid' },
        el('div', { class: 'cmp-side left' },
          el('div', { class: 'cmp-pname' }, selfName),
          el('div', { class: 'cmp-psub num' }, subA),
          aliasNote ? el('div', { class: 'cmp-palias' }, aliasNote) : ''),
        heroScore,
        el('div', { class: 'cmp-side right' },
          el('div', { class: 'cmp-pname' }, chosen.name),
          el('div', { class: 'cmp-psub num' }, subB),
          chosen.online ? el('div', { class: 'cmp-palias' }, L('Online-Freund', 'Online friend')) : '')
      ),
      el('div', { class: 'cmp-lead' },
        el('div', { class: 'cmp-lead-txt' }, leadText),
        el('div', { class: 'cmp-lead-bar' },
          el('div', { class: 'cmp-lead-a', style: `width:${leadPctA}%` }),
          el('div', { class: 'cmp-lead-b', style: `width:${leadPctB}%` })
        )
      )
    )
  );

  // --- 3. Umschalter: Alle Spiele vs. Nur direkte Duelle ---
  const modeSeg = el('div', { class: 'theme-seg cmp-modeseg', role: 'tablist', 'aria-label': L('Vergleichsbasis', 'Comparison scope') },
    el('button', {
      type: 'button',
      role: 'tab',
      'aria-selected': String(effectiveMode === 'all'),
      class: 'theme-opt' + (effectiveMode === 'all' ? ' on' : ''),
      onclick: () => { store.state.statsCompareMode = 'all'; store.save(); rerender(); }
    }, L('Alle Spiele', 'All Matches')),
    el('button', {
      type: 'button',
      role: 'tab',
      'aria-selected': String(effectiveMode === 'duel'),
      disabled: h2h.games === 0 ? '' : null,
      class: 'theme-opt' + (effectiveMode === 'duel' ? ' on' : ''),
      onclick: () => { if (!h2h.games) return; store.state.statsCompareMode = 'duel'; store.save(); rerender(); }
    }, L(`Direkte Duelle (${h2h.games})`, `Head-to-Head (${h2h.games})`))
  );
  card.append(modeSeg);

  if (serverError && chosen.online && !chosen.serverFriend) {
    card.append(el('p', { class: 'cmp-muted', style: 'margin:8px 0 0;text-align:center' },
      L('Server-Stats gerade offline, es werden deine lokalen Spiele gezeigt.', 'Server stats currently offline, showing local matches.')));
  }

  // --- 4. Vergleichs-Balken je Kennzahl ---
  const rowsWrap = el('div', { class: 'cmp-rows' },
    el('p', { class: 'cmp-legend' }, L('Die Balken wachsen von der Mitte nach außen: länger ist besser.', 'Bars grow from the centre outward: longer is better.')));
  for (const r of cmp.rows) {
    const va = fmtRowVal(r.numA, r.unit);
    const vb = fmtRowVal(r.numB, r.unit);
    const diffInfo = fmtDiff(r.diff, r.unit, r.invert);
    const lbl = L(r.de, r.en);

    rowsWrap.append(
      el('div', { class: 'cmp-row' },
        el('div', { class: 'cmp-row-head' },
          el('div', { class: 'cmp-val left num' + (r.better === 'a' ? ' win' : '') }, va),
          el('div', { class: 'cmp-lbl' },
            el('span', {}, lbl),
            r.invert ? el('small', { class: 'cmp-hint' }, L('weniger = besser', 'lower = better')) : '',
            diffInfo ? el('span', { class: 'cmp-diff num' + (diffInfo.goodForA ? ' pos' : ' neg') }, diffInfo.text) : ''),
          el('div', { class: 'cmp-val right num' + (r.better === 'b' ? ' win' : '') }, vb)
        ),
        el('div', { class: 'cmp-bars' },
          el('div', { class: 'cmp-track left' },
            el('div', { class: 'cmp-fill' + (r.better === 'a' ? ' win' : ''), style: `width:${r.shareA}%` })),
          el('div', { class: 'cmp-track right' },
            el('div', { class: 'cmp-fill' + (r.better === 'b' ? ' win' : ''), style: `width:${r.shareB}%` }))
        )
      )
    );
  }
  card.append(rowsWrap);

  // KAY 17.12.: Treffer pro Zahl in % - beide Spieler nebeneinander (im Duell-Modus nur gemeinsame Spiele)
  try {
    const inSet = (set) => (n) => set.some(x => normName(x) === normName(n));
    const isA = inSet(selfAliases), isB = inSet(chosen.aliases);
    const pool = effectiveMode === 'duel'
      ? games.filter(g => (g.players || []).some(isA) && (g.players || []).some(isB))
      : games;
    const thA = [], thB = [];
    for (const g of pool) for (const t of g.boardThrows || []) { if (isA(t.p)) thA.push(t); else if (isB(t.p)) thB.push(t); }
    const hc = hitCompare(thA, thB, selfName, chosen.name);
    if (hc) card.append(
      el('div', { class: 'sect-head', style: 'font-size:13px;font-weight:800;letter-spacing:.06em;margin-top:18px;padding-top:14px' }, L('Treffer pro Zahl in %', 'Hits per number in %')),
      hc);
  } catch (e) { /* Vergleich darf nie brechen */ }

  // --- 5. Gemeinsame Duelle (Match-Historie, klickbar für Replay) ---
  card.append(
    el('div', { class: 'sect-head', style: 'font-size:13px;font-weight:800;letter-spacing:.06em;margin-top:18px;padding-top:14px' },
      L('Direkte Duelle', 'Head-to-Head Matches'))
  );
  if (h2h.matches.length) {
    const mList = el('div', { class: 'cmp-matches' });
    for (const m of h2h.matches) {
      const clickable = !!(m.game && showReplay);
      const item = el('div', {
        class: 'listitem cmp-match' + (clickable ? ' clickable' : ''),
        onclick: clickable ? () => showReplay(m.game, { won: m.wonA, avg: m.avgA }) : null
      },
      el('div', { class: 'grow', style: 'min-width:0' },
        el('div', { class: 'cmp-mtitle' },
          `${m.label} · ${m.date ? fmtDateMed(m.date) : ''}`),
        el('div', { class: 'cmp-muted num', style: 'margin-top:2px' },
          `${selfName} Ø ${m.avgA != null ? fmt(m.avgA) : '-'}  ·  ${chosen.name} Ø ${m.avgB != null ? fmt(m.avgB) : '-'}`)),
      el('div', { class: 'cmp-mscore num' },
        el('span', { class: m.wonA ? 'win' : '' }, String(m.legsA)),
        el('span', { class: 'sep' }, ':'),
        el('span', { class: m.wonB ? 'win' : '' }, String(m.legsB)))
      );
      mList.append(item);
    }
    card.append(mList);
    if (h2h.matches.some(m => m.game)) {
      card.append(el('p', { class: 'cmp-muted', style: 'margin:8px 0 0;text-align:center' },
        L('Tippe ein Match an für das Leg-Replay.', 'Tap a match for leg-by-leg replay.')));
    }
  } else {
    card.append(
      el('p', { class: 'cmp-muted', style: 'margin:6px 0 12px' },
        L(`Noch kein gemeinsames Match gegen ${chosen.name}. Oben siehst du eure Gesamt-Werte im Vergleich.`,
          `No head-to-head match against ${chosen.name} yet. Your overall stats are compared above.`)),
      el('button', { class: 'btn wide', onclick: () => { location.hash = chosen.online ? '#/online' : '#/play'; } },
        chosen.online ? L('Online-Match anbieten', 'Challenge Online') : L('Direktes Match starten', 'Start Match'))
    );
  }

  view.append(card);
}
