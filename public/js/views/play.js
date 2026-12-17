// Spiel-Ansicht: TV-Broadcast-Layout (DartCounter-Sprache: grosse farbige Spielerkarten,
// riesige Scores). Zahlenpad ist die Haupteingabe — Tap zaehlt SOFORT, Auto-Weiter nach
// 3 Darts. Board nur optional als Overlay ("Scheibe zeigen", Standard aus).

import { newX01, applyDart, averages, setupFromSettings } from '/js/core/x01.js';
import { openGames, parkActiveSession, resumeParkedSession, discardParkedSession } from '/js/core/multisession.js';
import { isStore, nativeMatchFinished } from '/js/store.js';
import { newCricket, applyCricketDart, cricketNextTurn } from '/js/core/cricket.js';
import { newHalveIt, applyHalveDart, HALVE_TARGETS } from '/js/core/halveit.js';
import { newKiller, killerChooseField, applyKillerDart, KILLER_FIELDS } from '/js/core/killer.js';
import { buildX01GameRecord } from '/js/core/result.js';
import { renderMatchResult, showSetSummary, legFlashLine, hitsForMatch } from '/js/views/matchstats-ui.js';
import { makeThrow } from '/js/core/segments.js';
import { checkoutAlternatives, suggestCheckout } from '/js/core/checkout.js';
import { addGame, nothingThrown } from '/js/core/storage.js';
import { computePlayerStats } from '/js/core/stats.js';
import { buildBoard, buildHeatmap } from '/js/board.js';
import { el, icon, toast, uid } from '/js/util.js';
import { getAuth } from '/js/api.js';
import { callVisitEnd, callGameShot, callSetWon, callWhatPerformance, callBigFish, clearQueue, flushPending, callerBusyMs, callerSettings, preloadForRest, unlockAudio, warmAudioPool, warmClipCache, warmClipProgress } from '/js/caller-voice.js';
import { newRecordsBroken } from '/js/core/records.js';
import { turnHoldMs } from '/js/core/turnhold.js';
import { padThrow, padSpecial, pushSnapshot, popSnapshot, checkoutLine, HAPTIC } from '/js/core/pad.js';
import { activePlayer, store, rerender, fitGameScreen } from '/js/app.js';
import { L, fmtDec } from '/js/core/i18n.js';
import { autoSync } from '/js/sync.js';
import { cricketMarksTable } from '/js/views/cricket-ui.js';
import { mountCam, unmountCam, toggleAufnahme, tapEingabeAnbinden, autoKalibriere, leseAnsichtsZoom, starteKorrekturTap, segVonPixel } from '/js/views/camera.js';
import { saveCal, setCal, camCalRef, gitterTest } from '/js/views/camera.js';
import { lerneAusKorrektur } from '/js/core/camera-engine.js';

const STARTS = [101, 170, 301, 501, 701, 1001];
const restTickMemo = {}; // letzter Rest je Spieler — fuer den Score-Tick beim Wechsel
export const PLAYER_COLORS = ['#c94343', '#f4f4f2', '#5aa9c9', '#a58bd6']; // KAY 13.12.: DartsWorld-ruhig (Rot, Weiss, Stahlblau, Flieder)

function buzz(pattern) {
  try { navigator.vibrate && navigator.vibrate(pattern); } catch (e) { /* egal */ }
}

export function renderPlay(view, arg) {
  const session = store.state.session;
  // KAY 12.12.: "#/play/neu" oeffnet das Setup TROTZ laufendem Spiel — mehrere Spiele parallel.
  if (arg === 'neu' || arg === 'new') return renderSetup(view);
  if (session && session.type === 'cricket') return renderCricketGame(view);
  if (session && session.type === 'halveit') return renderHalveGame(view);
  if (session && session.type === 'killer') return renderKillerGame(view);
  if (session && session.type === 'x01') return renderX01Game(view);
  return renderSetup(view);
}

/* ---------------- Setup ---------------- */
// KAY 12.12.: mehrere Spiele parallel — das aktive und alle geparkten oben im Setup.
function openGamesPanel() {
  const open = openGames(store.state, uid);
  if (!open.length) return el('span');
  const when = (iso) => {
    if (!iso) return '';
    try { return new Date(iso).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }); } catch (e) { return ''; }
  };
  const leave = () => {
    if (location.hash !== '#/play') location.hash = '#/play'; else rerender();
    window.__DARTPRO_SESSION_ACTIVE = true;
    try { navigator.vibrate && navigator.vibrate(HAPTIC.tap); } catch (e) { /* egal */ }
  };
  return el('div', { class: 'panel opengames' },
    el('h2', { class: 'mt0' }, L('Laufende Spiele', 'Open matches')),
    el('p', { class: 'small muted', style: 'margin:0 0 10px' },
      L('Deine offenen Spiele bleiben erhalten. Starte ruhig ein weiteres und komme später zurück.', 'Your open matches are kept. Start another one and come back later.')),
    ...open.map(g => el('div', { class: 'listitem opengame-item' },
      el('div', { class: 'grow' },
        el('div', { class: 'title' }, g.players.join(' vs ') || L('Einzelspieler', 'Solo')),
        el('div', { class: 'sub num' }, g.typeLabel + (g.score ? ' · ' + g.score : '') + (when(g.date) ? ' · ' + when(g.date) : ''))),
      g.active
        ? el('button', { class: 'btn small primary', onclick: leave }, L('Weiterspielen', 'Keep playing'))
        : el('div', { class: 'row', style: 'gap:6px' },
          el('button', {
            class: 'btn small primary', onclick: () => {
              if (!resumeParkedSession(store.state, g.key, uid)) return toast(L('Spiel nicht mehr vorhanden', 'Match no longer available'));
              store.save();
              leave();
            }
          }, L('Fortsetzen', 'Resume')),
          el('button', {
            class: 'btn small danger', onclick: () => showConfirmModal({
              title: L('Spiel wirklich verwerfen?', 'Really discard match?'),
              body: (g.players.join(' vs ') || L('Einzelspieler', 'Solo')) + ' · ' + g.typeLabel + (g.score ? ' · ' + g.score : '') + '. ' + L('Der Spielstand geht unwiderruflich verloren.', 'The score will be lost permanently.'),
              actions: [
                { label: L('Behalten', 'Keep'), kind: 'primary' },
                { label: L('Verwerfen', 'Discard'), kind: 'danger', onClick: () => { discardParkedSession(store.state, g.key); store.save(); rerender(); } }
              ]
            })
          }, L('Verwerfen', 'Discard'))))));
}

function renderSetup(view) {
  try { unmountCam(); } catch (e) {} // Spiel vorbei => Kamera aus
  view.className = 'view view-setup';
  const playerFallback = (i) => L('Spieler ', 'Player ') + (i + 1);
  const profiles = store.state.profiles.map(p => p.name);
  const names = [...new Set([activePlayer(), ...profiles, playerFallback(1), playerFallback(2), playerFallback(3)])].slice(0, 4);
  // KAY-NEU: gemerkte Voreinstellung — zuletzt genutzte Kombi ist vorausgewaehlt
  const sel = { ...setupFromSettings(store.state.settings), doubleOut: true, doubleIn: false, count: 1, useBoard: false };

  const nameInputs = names.map((n, i) => {
    const inp = el('input', {
      type: 'text', value: i === 0 ? n : (/^(Spieler|Player)\b/.test(n) ? '' : n),
      'data-pi': i, placeholder: L('Name Spieler ', 'Player ') + (i + 1), maxlength: 24
    });
    inp.addEventListener('input', () => { delete inp.dataset.aid; }); // Hand-Edit loescht Konto-Verknuepfung
    return inp;
  });
  // KAY 05.12.: nur so viele Namensfelder wie Spieler gewaehlt
  const nameRows = nameInputs.map((inp, i) => el('div', { class: 'spinput', style: '--pc:' + PLAYER_COLORS[i] }, inp));
  function syncNameRows() { nameRows.forEach((r, i) => { r.hidden = i >= sel.count; }); }
  syncNameRows();

  // KAY 11.11.: GLEICHE Spieler lokal wie im Netzwerk — Freunde direkt antippbar,
  // Statistik laeuft dann lokal + online zusammen (Sync stellt Spiele allen Beteiligten zu).
  const friendRows = el('div', { class: 'row', style: 'flex-wrap:wrap;gap:6px;margin:2px 0 8px' });
  const fillFriend = (name, userId) => {
    // KAY 05.12.: nur SICHTBARE Felder (0..count-1) belegen — sonst landete der Freund in einem
    // ausgeblendeten Feld und war weder zu sehen noch im Spiel
    const visible = nameInputs.slice(0, sel.count);
    if (visible.some(i2 => i2.value.trim().toLowerCase() === String(name).trim().toLowerCase())) return toast(name + L(' ist schon dabei', ' is already added'));
    let inp = visible.find(i2 => !i2.value.trim() && i2.dataset.pi !== '0') || visible.find(i2 => !i2.value.trim());
    if (!inp && sel.count < 4) {
      // KAY 04.12.: Freund-Chip erhoehlt automatisch die Spieler-Anzahl
      sel.count++;
      countChips.forEach(c => c.classList.remove('on'));
      countChips[sel.count - 1].classList.add('on');
      inp = nameInputs[sel.count - 1];
      inp.value = ''; // evtl. vorbelegter Profilname im bisher versteckten Feld
      syncNameRows();
    }
    if (!inp) return toast(L('Alle Felder belegt', 'All slots filled'));
    inp.value = name;
    inp.dispatchEvent(new Event('input', { bubbles: true }));
    inp.dataset.aid = String(userId); // NACH dispatch setzen (Listener loescht aid)
    buzz(HAPTIC.tap);
  };
  const renderFriendChips = () => {
    friendRows.innerHTML = '';
    const friends = store.state.friends || [];
    if (!friends.length) return;
    friendRows.append(el('span', { class: 'small muted', style: 'align-self:center' }, L('Netzwerk:', 'Network:')));
    for (const f of friends) {
      friendRows.append(el('button', { class: 'chip', onclick: () => fillFriend(f.name, f.userId) }, icon('i-users'), ' ', f.name));
    }
  };
  renderFriendChips();
  const profileRows = el('div', { class: 'row', style: 'flex-wrap:wrap;gap:6px;margin:2px 0 8px' });
  const renderProfileChips = () => {
    profileRows.innerHTML = '';
    const profiles = store.state.profiles || [];
    if (!profiles.length) return;
    profileRows.append(el('span', { class: 'small muted', style: 'align-self:center' }, L('Profile:', 'Profiles:')));
    for (const p of profiles) {
      profileRows.append(el('button', { class: 'chip', onclick: () => fillFriend(p.name, p.accountId) }, p.name));
    }
  };
  renderProfileChips();
  if (getAuth()?.token && !(store.state.friends || []).length && !store.state.friendsLoaded) {
    store.state.friendsLoaded = true; // nur einmal pro App-Start automatisch
    import('/js/api.js').then(({ api }) => api.friends().then(fs => {
      store.state.friends = (fs || []).map(f => ({ userId: f.userId ?? f.id, name: f.name }));
      store.save(); renderFriendChips();
    })).catch(() => {});
  }

  const startChips = STARTS.map(s => el('button', {
    class: 'chip num' + (s === sel.start ? ' on' : ''), onclick: (e) => {
      sel.start = s;
      startChips.forEach(c => c.classList.remove('on'));
      e.currentTarget.classList.add('on');
    }
  }, String(s)));

  const ftLabel = el('div', { class: 'small muted mt', style: 'margin:0 0 6px' },
    sel.setsTo > 0 ? L('Legs pro Satz (First to)', 'Legs per set (first to)') : L('Legs fürs Match (First to)', 'Legs to win (first to)'));
  const ftChips = [1, 2, 3, 5].map(n => el('button', {
    class: 'chip num' + (n === sel.firstTo ? ' on' : ''), onclick: (e) => {
      sel.firstTo = n;
      ftChips.forEach(c => c.classList.remove('on'));
      e.currentTarget.classList.add('on');
    }
  }, String(n)));

  // KAY-NEU: Sätze konfigurierbar — Best of N oder nur Legs (Default)
  sel.setsTo = store.state.settings.lastSetsTo || 0;
  const setsLabel = el('div', { class: 'small muted mt', style: 'margin:0 0 6px' }, L('Sätze (Best of)', 'Sets (best of)'));
  const setChips = [0, 3, 5, 7].map(n => el('button', {
    class: 'chip' + (n ? ' num' : '') + (sel.setsTo === n ? ' on' : ''), onclick: (e) => {
      sel.setsTo = n;
      store.state.settings.lastSetsTo = n;
      ftLabel.textContent = sel.setsTo > 0 ? L('Legs pro Satz (First to)', 'Legs per set (first to)') : L('Legs fürs Match (First to)', 'Legs to win (first to)');
      setChips.forEach(c => c.classList.remove('on'));
      e.currentTarget.classList.add('on');
    }
  }, n === 0 ? L('Keine', 'None') : String(n)));

  const countChips = [1, 2, 3, 4].map(n => el('button', {
    class: 'chip num' + (n === 1 ? ' on' : ''), onclick: (e) => {
      sel.count = n;
      countChips.forEach(c => c.classList.remove('on'));
      e.currentTarget.classList.add('on');
      syncNameRows();
    }
  }, String(n)));

  const modeChips = [['x01', 'X01'], ['cricket', 'Cricket'], ['cutthroat', 'Cut-Throat'], ['halveit', 'Halve-It'], ['killer', 'Killer']].map(([v, label]) => el('button', {
    class: 'chip' + (v === sel.mode ? ' on' : ''), onclick: (e) => {
      sel.mode = v;
      modeChips.forEach(c => c.classList.remove('on'));
      e.currentTarget.classList.add('on');
      x01opts.style.display = v === 'x01' ? '' : 'none';
    }
  }, label));

  const outBtn = toggleChip('Double Out', true, v => sel.doubleOut = v);
  const inBtn = toggleChip('Double In', false, v => sel.doubleIn = v);
  const boardBtn = el('button', { class: 'chip opt', onclick: () => { sel.useBoard = !sel.useBoard; boardBtn.classList.toggle('on', sel.useBoard); } }, icon('i-target'), L('Dartboard', 'Dartboard'));
  const camBtn = el('button', { class: 'chip opt', onclick: () => { sel.useCamera = !sel.useCamera; camBtn.classList.toggle('on', sel.useCamera); } }, icon('i-camera'), L('Kamera zählt', 'Camera scores'));
  const x01opts = el('div', { style: 'display:' + (sel.mode === 'x01' ? '' : 'none') },
    el('div', { class: 'sect-head' }, el('span', { class: 'snr' }, '2'), ' ' + L('Startpunktzahl', 'Starting Score')),
    el('div', { class: 'row seg seg6' }, ...startChips),
    el('div', { class: 'sect-head' }, el('span', { class: 'snr' }, '3'), ' Match'),
    el('div', { class: 'row seg seg2' }, outBtn, inBtn),
    ftLabel,
    el('div', { class: 'row seg seg4' }, ...ftChips),
    setsLabel,
    el('div', { class: 'row seg seg4' }, ...setChips),
    el('div', { class: 'small muted mt', style: 'margin:0 0 6px' }, L('Eingabe', 'Input')),
    el('div', { class: 'row seg seg2 optrow' }, boardBtn, ...(isStore() ? [] : [camBtn]))
  );

  const startBtn = el('button', {
    class: 'btn primary', onclick: () => {
      // KAY 05.12.: leeres Feld = "Spieler N" (frueher verworfen -> 2. Spieler fehlte im Spiel)
      const chosen = nameInputs.slice(0, sel.count).map((inp, i) => inp.value.trim() || playerFallback(i));
      if (!chosen.length) return toast(L('Mindestens ein Spielername', 'Enter at least one player name'));
      // KAY 11.11.: Account-IDs je Spieler mitnehmen (Freunde + eigener Account) —
      // damit lokale Spiele beim Sync allen Beteiligten zugestellt werden.
      const aids = nameInputs.slice(0, sel.count).map(inp => inp.dataset.aid || null);
      parkActiveSession(store.state, uid); // laufendes Spiel bleibt erhalten (siehe offene Spiele)
      if (sel.mode === 'x01') {
        const st = newX01({ start: sel.start, players: chosen, doubleOut: sel.doubleOut, doubleIn: sel.doubleIn, firstTo: sel.firstTo, setsTo: sel.setsTo, id: uid() });
        st.accountIds = chosen.map((nm, i) => aids[i] ? Number(aids[i]) : (getAuth() && getAuth().name === nm ? getAuth().userId : null));
        store.state.session = { type: 'x01', state: st, snapshots: [], useBoard: sel.useBoard, useCamera: !!sel.useCamera, date: new Date().toISOString() };
      } else if (sel.mode === 'killer') {
        const st = newKiller({ players: chosen });
        st.accountIds = chosen.map((nm, i) => aids[i] ? Number(aids[i]) : (getAuth() && getAuth().name === nm ? getAuth().userId : null));
        store.state.session = { type: 'killer', state: st, snapshots: [], useBoard: sel.useBoard, useCamera: !!sel.useCamera, date: new Date().toISOString() };
      } else if (sel.mode === 'halveit') {
        const st = newHalveIt({ players: chosen });
        st.accountIds = chosen.map((nm, i) => aids[i] ? Number(aids[i]) : (getAuth() && getAuth().name === nm ? getAuth().userId : null));
        store.state.session = { type: 'halveit', state: st, snapshots: [], useBoard: sel.useBoard, useCamera: !!sel.useCamera, date: new Date().toISOString() };
      } else {
        const st = newCricket({ players: chosen, cutThroat: sel.mode === 'cutthroat' });
        st.accountIds = chosen.map((nm, i) => aids[i] ? Number(aids[i]) : (getAuth() && getAuth().name === nm ? getAuth().userId : null));
        store.state.session = { type: 'cricket', state: st, snapshots: [], useBoard: sel.useBoard, useCamera: !!sel.useCamera, date: new Date().toISOString() };
      }
      store.state.settings.lastMode = sel.mode;
      store.state.settings.lastStart = sel.start;
      store.state.settings.lastFirstTo = sel.firstTo;
      store.state.settings.lastSetsTo = sel.setsTo;
      store.save();
      window.__DARTPRO_SESSION_ACTIVE = true;
      // KAY-NEU: Auto-Fullscreen im selben Tap (Geste-Constraint) — ohne Browserleiste
      try {
        const standalone = window.matchMedia && window.matchMedia('(display-mode: standalone)').matches;
        if (!standalone && !document.fullscreenElement && document.documentElement.requestFullscreen) {
          document.documentElement.requestFullscreen().catch(() => {});
        }
      } catch (e) { /* egal */ }
      // iOS-PWA: Audio-Element-Pool JETZT (in der User-Geste) vorbereiten, damit
      // mitten im Spiel kein Element mehr erzeugt/entsperrt werden muss -> keine
      // abgeschnittenen Clips, Reihenfolge 100%.
      unlockAudio();
      warmAudioPool(6);
      warmClipCache(2);
      if (sel.mode === 'x01') preloadForRest(sel.start);
      // KAY 13.12.: aus "#/play/neu" heraus gestartet -> zurueck auf #/play, sonst zeigt der Router wieder das Setup
      if (location.hash !== '#/play') location.hash = '#/play'; else rerender();
    }
  }, icon('i-target'), L('Spiel starten', 'Start Match'));

  const warmLine = el('p', { class: 'setup-warmline', id: 'clipwarm' }, '');
  const ctaSum = el('div', { class: 'cta-sum num', 'aria-live': 'polite' });
  (function tickWarm() {
    const w = warmClipProgress();
    if (!w.running && w.total === 0) { import('/js/caller-voice.js').then(m => m.warmClipCache(2)).catch(() => {}); }
    // KAY 05.12.: Fortschritt als duenne Leiste im Start-Button statt loser Textzeile
    const pct = Math.round(w.done / Math.max(1, w.total) * 100);
    warmLine.textContent = '';
    let fill = startBtn.querySelector('.warmfill');
    if (w.running) { if (!fill) { fill = el('span', { class: 'warmfill' }); startBtn.append(fill); } fill.style.width = pct + '%'; startBtn.title = L('Caller wird geladen ', 'Loading caller ') + pct + ' %'; }
    else if (fill) fill.remove();
    if (w.running) setTimeout(tickWarm, 500);
  })();

  view.append(
    // KAY 12.12.: gleicher Seitenkopf wie alle Tabs, laufende Spiele DARUNTER
    el('p', { class: 'kicker' }, L('Spielen', 'Play')),
    el('h1', { class: 'display' }, L('Neues Spiel', 'New Match')),
    openGamesPanel(),
    el('div', { class: 'setup-card' },
      el('div', { class: 'sect-head first' }, el('span', { class: 'snr' }, '1'), ' ' + L('Spielmodus', 'Game Mode')),
      el('div', { class: 'row seg seg3' }, ...modeChips),
      x01opts,
      el('div', { class: 'sect-head' }, el('span', { class: 'snr' }, '4'), ' ' + L('Spieler', 'Players')),
      el('div', { class: 'row seg seg4' }, ...countChips),
      friendRows,
      profileRows,
      ...nameRows
    ),
    el('div', { class: 'cta-bar' }, ctaSum, startBtn),
    warmLine
  );
  // KAY 12.12.: Live-Zusammenfassung ueber dem Start-Knopf (was gleich gespielt wird)
  const MODE_LBL = { x01: 'X01', cricket: 'Cricket', cutthroat: 'Cut-Throat', halveit: 'Halve-It', killer: 'Killer' };
  const paintSum = () => {
    const parts = sel.mode === 'x01'
      ? [String(sel.start), sel.doubleOut ? 'Double Out' : 'Single Out', sel.doubleIn ? 'Double In' : null,
        sel.setsTo ? L('Best of ' + sel.setsTo + ' Sätze, je FT' + sel.firstTo, 'Best of ' + sel.setsTo + ' sets, FT' + sel.firstTo) : 'First to ' + sel.firstTo]
      : [MODE_LBL[sel.mode] || sel.mode];
    const n = sel.count || 1;
    parts.push(n === 1 ? L('1 Spieler', '1 player') : n + L(' Spieler', ' players'));
    ctaSum.textContent = parts.filter(Boolean).join(' · ');
  };
  paintSum();
  view.addEventListener('click', () => setTimeout(paintSum, 0));
}

function toggleChip(label, init, cb) {
  const b = el('button', { class: 'chip' + (init ? ' on' : ''), onclick: () => { const on = b.classList.toggle('on'); cb(on); } }, label);
  return b;
}

function renderX01Game(view) {
  const session = store.state.session;
  const st = session.state;
  view.innerHTML = '';
  view.className = 'view view-game';

  const top = el('div', { class: 'gtop' },
    el('button', { class: 'gbtn icon', onclick: endEarly, title: L('Beenden', 'End match') }, icon('i-x')),
    el('span', { class: 'glabel' }, `${st.start} · ${st.doubleOut ? 'D-Out' : 'S-Out'}${st.doubleIn ? ' · D-In' : ''}${st.firstTo > 1 ? ' · FT' + st.firstTo : ''}${st.setsTo ? ' · BO' + st.setsTo + ' Sets' : ''}`),
    el('span', { class: 'spacer' }),
    session.useBoard ? el('button', { class: 'gbtn icon', onclick: () => showBoardOverlay(session), title: L('Scheibe', 'Board') }, icon('i-target')) : '',
    ...(isStore() ? [] : [el('button', { class: 'gbtn icon cam' + (session.useCamera ? ' on' : ''), id: 'camtoggle', onclick: (e) => {
      session.useCamera = !session.useCamera;
      store.save();
      if (session.useCamera) {
        const host = document.getElementById('camhost') || (() => {
          const h = el('div', { id: 'camhost', style: 'position:fixed;top:0;left:0;right:0;height:55vh;z-index:30;background:#141719;padding:6px 8px 4px;box-sizing:border-box' });
          document.body.append(h);
          const vg = document.querySelector('.view-game');
          if (vg) { vg.style.paddingTop = 'calc(55vh + 10px)'; vg.style.minHeight = '0'; vg.style.height = 'auto'; }
          return h;
        })();
        mountCam(host, (seg, punkt) => {
          zeigeKorrekturBanner(session, document.getElementById('view'), seg, punkt);
          firePad(session, document.getElementById('view'), () => makeThrow(seg.k === 'outer' ? 'outer' : seg.k, seg.n));
        });
        e.currentTarget.classList.add('on');
      } else {
        unmountCam();
        const h = document.getElementById('camhost'); if (h) h.remove();
        const vg = document.querySelector('.view-game'); if (vg) vg.style.paddingTop = '';
        e.currentTarget.classList.remove('on');
      }
    }, title: L('Kamera', 'Camera') }, icon('i-camera'))]),
    // KAY 05.12.: Trefferbild gross (fuer 3-4 Spieler, wo das Mini-Board keinen Platz hat)
    el('button', { class: 'gbtn icon', title: L('Trefferbild', 'Hit Map'), 'aria-label': L('Trefferbild anzeigen', 'Show hit map'), onclick: () => openHeatOverlay(session) }, icon('i-target'))
  );

  const cards = el('div', { class: 'sb-table', id: 'scorecards' });
  const checkout = el('div', { class: 'checkout-banner', id: 'coline' });
  const visitbar = el('div', { class: 'visitbar', id: 'visitbar' });
  const pad = el('div', { class: 'pad', id: 'pad' });

  const statusline = el('div', { class: 'statusline', id: 'statusline' });
  const miniboard = el('div', { class: 'miniboard', id: 'miniboard' });
  view.append(top, cards, checkout, visitbar, statusline, miniboard, pad);

  // KAY: KAMERA VOLLAUTO (X01) - PiP oben, erkennt Wuerfe, zaehlt SELBST (3s Korrektur)
  if (session.useCamera && !isStore()) {
    // Mit Kamera brauchst du das Zahlenpad nicht: einklappen, MISS + Pad-Toggle bleiben
    pad.style.display = 'none';
    const padToggleTxt = el('span', {}, 'Zahlenpad');
    const manualRow = el('div', { class: 'row', style: 'gap:8px' },
      el('button', { class: 'padkey miss', style: 'flex:1;min-height:44px', onclick: () => firePad(session, view, () => makeThrow('miss', 0)) }, 'MISS'),
      el('button', { class: 'gbtn', style: 'flex:2;min-height:44px', onclick: () => {
        const offen = pad.style.display !== 'none';
        pad.style.display = offen ? 'none' : '';
        padToggleTxt.textContent = offen ? 'Zahlenpad' : 'Pad ausblenden';
        fitGameScreen ? null : null;
      } }, padToggleTxt));
    view.insertBefore(manualRow, pad);
    const camHost = document.getElementById('camhost') || (() => {
      const h = el('div', { id: 'camhost', style: 'position:fixed;top:0;left:0;right:0;height:55vh;z-index:30;background:#141719;padding:6px 8px 4px;box-sizing:border-box' });
      document.body.append(h);
      const vg = document.querySelector('.view-game');
      if (vg) { vg.style.paddingTop = 'calc(55vh + 10px)'; vg.style.minHeight = '0'; vg.style.height = 'auto'; }
      const quit = el('button', { class: 'gbtn danger', style: 'position:absolute;top:8px;right:8px;z-index:5', onclick: () => endEarly() }, 'Beenden');
      const camHinweis = el('div', { id: 'camHinweis', style: 'position:absolute;bottom:64px;left:50%;transform:translateX(-50%);background:rgba(7,11,9,.92);border:1px solid var(--green);padding:10px 22px;border-radius:12px;font-size:16px;font-weight:900;color:#fff;z-index:5;letter-spacing:.04em;white-space:nowrap;box-shadow:0 8px 24px rgba(0,0,0,.6);animation:camPulse 1.2s ease-in-out infinite' }, '👆 TIPP JETZT auf deinen Treffer');
      h.append(camHinweis);
      // ECHTE Auto-Kalibrierung: Ein Button, Scheibe muss sichtbar sein, fertig.
      const kalibStatus = store.state.settings.cameraCal;
      const kalibBtn = el('button', { class: 'btn primary', style: 'position:absolute;bottom:10px;left:50%;transform:translateX(-50%);z-index:5;min-height:40px;padding:8px 18px' }, kalibStatus ? 'Scheibe neu kalibrieren' : '① SCHEIBE KALIBRIEREN');
      kalibBtn.onclick = async () => {
        kalibBtn.textContent = 'Kalibriere… 0 %';
        kalibBtn.disabled = true;
        const v = document.querySelector('#camhost video');
        const erg = v ? await autoKalibriere(v, (p, gute, bestQ) => {
          kalibBtn.textContent = 'Kalibriere… ' + p + ' %';
          // KAY: Klartext - SEHE SCHEIBE oder eben nicht, MIT Messwerten
          camHinweis.style.animation = 'none';
          camHinweis.style.borderColor = gute > 0 ? 'var(--green)' : '#e33';
          camHinweis.textContent = gute > 0
            ? 'SEHE SCHEIBE ✓ (q=' + bestQ + ') - messe ' + p + ' %…'
            : 'sehe noch KEINE Scheibe… (' + p + ' %, q=' + bestQ + ')';
        }) : null;
        kalibBtn.disabled = false;
        if (erg) {
          setCal(erg); saveCal();
          kalibBtn.textContent = '✓ Kalibriert (R=' + Math.round(erg.r) + 'px) - nochmal';
          camHinweis.textContent = 'KALIBRIERT ✓ - wirf und tippe deine Treffer';
          // ERKANNTES BOARD ALS OVERLAY: Raster bleibt dauerhaft sichtbar
          zeichneBoardOverlay(v, erg);
          setTimeout(() => { kalibBtn.textContent = 'Scheibe neu kalibrieren'; }, 2500);
        } else {
          const d = autoKalibriere.diag;
          kalibBtn.textContent = '✗ Nicht erkannt - nochmal';
          camHinweis.style.borderColor = '#e33';
          camHinweis.textContent = 'SEHE SCHEIBE NICHT ✗ ' + (d ? d.warum : 'unbekannter Grund');
        }
      };
      h.append(kalibBtn);
      // GITTERMODELL: Scheibe pixel-fuer-pixel gegen das Soll-Modell vermessen
      const gitterBtn = el('button', { class: 'btn', style: 'position:absolute;bottom:10px;right:10px;z-index:5;min-height:40px;padding:8px 12px', onclick: () => {
        const v = document.querySelector('#camhost video');
        const c = camCalRef();
        if (!v || !v.videoWidth || !c) { camHinweis.textContent = 'ERST SCHEIBE KALIBRIEREN, dann Gitter-Test'; return; }
        const erg = gitterTest(v, c);
        if (erg && erg.fehlerText) camHinweis.textContent = 'Gitter-Test: kein Kamerabild - Kamera an?';
      } }, '🔍 Gitter');
      h.append(gitterBtn);
      const recLabel = el('span', {}, 'Rec');
      const rec = el('button', { class: 'gbtn', style: 'position:absolute;top:8px;right:86px;z-index:5', onclick: async () => {
        const zustand = await toggleAufnahme((size) => { recLabel.textContent = 'Rec'; window.__recInfo = 'fertig ' + (size / 1e6).toFixed(1) + 'MB'; });
        recLabel.textContent = zustand === 'aufnahme läuft' ? 'STOP' : 'Rec';
      } }, recLabel);
      h.append(rec, quit);
      return h;
    })();
    mountCam(camHost, (seg, punkt) => {
      zeigeKorrekturBanner(session, view, seg, punkt);
      firePad(session, view, () => makeThrow(seg.k === 'outer' ? 'outer' : seg.k, seg.n));
    }, (st) => {
      // Orientierungswechsel: Auto-Nachkalibrierung sichtbar machen
      const ch = document.getElementById('camHinweis');
      if (!ch) return;
      if (st === 'orient') { ch.textContent = 'Orientierung geändert, kalibriere neu...'; ch.style.borderColor = 'var(--gold)'; }
      if (st === 'orient-ok') { ch.textContent = 'NEU KALIBRIERT ✓ - weiter'; ch.style.borderColor = 'var(--green)'; }
      if (st === 'orient-fail') { ch.textContent = 'Neu kalibrieren: Bull-Mitte + untere Doppelkante tippen'; ch.style.borderColor = '#e33'; }
    });
    // KAY: TAP-AUF-DIE-SCHEIBE - Kamerabild ist das Eingabepad
    setTimeout(() => {
      const v = document.querySelector('#camhost video');
      if (v && camCalRef()) zeichneBoardOverlay(v, camCalRef());
      if (v) tapEingabeAnbinden(v, (seg) => {
        firePad(session, view, () => makeThrow(seg.k === 'outer' ? 'outer' : seg.k, seg.n));
        camHinweis.textContent = '✓ ' + seg.label + ' GESPEICHERT';
        camHinweis.style.animation = 'none';
        camHinweis.style.borderColor = 'var(--gold)';
        setTimeout(() => { camHinweis.textContent = '👆 TIPP JETZT auf deinen Treffer'; camHinweis.style.animation = ''; camHinweis.style.borderColor = 'var(--green)'; }, 1300);
      }, () => { camHinweis.textContent = 'KALIBRIEREN: TIPPE Bull-Mitte, dann untere Doppelkante'; });
    }, 900);
  }
  view.append(el('div', { id: 'bigevent' }), el('div', { id: 'boardoverlay' }));

  paintGame(view, session);
  buildPad(view, session);
  requestAnimationFrame(() => fitGameScreen());

  // KAY-NEU: laufendes Spiel fortgesetzt -> erster Tap im Spiel holt Vollbild (Geste noetig)
  if (!window.matchMedia?.('(display-mode: standalone)').matches) {
    view.addEventListener('pointerdown', () => {
      try {
        if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
          document.documentElement.requestFullscreen().catch(() => {});
        }
      } catch (e) { /* egal */ }
    }, { once: true });
  }
}

/* ---- Pad: Tap zaehlt SOFORT ---- */
function buildPad(view, session) {
  // KAY 05.12. v3: 7er-Tastenfeld (1-20 + 25) und Aktionsreihe 0 | DOUBLE | TRIPLE | ZURUECK.
  // DOUBLE/TRIPLE gelten fuer genau einen Wurf, danach automatisch wieder Single.
  const pad = view.querySelector('#pad');
  if (!pad) return;
  // Jeder Neuaufbau (neues Spiel, Spielerwechsel, App-Neustart) startet in Single:
  // ein gespeichertes DOUBLE/TRIPLE darf nie den ersten Wurf verfaelschen.
  session.padMode = 'single';
  pad.dataset.mode = 'single';
  const setMode = (m) => {
    session.padMode = m;
    pad.dataset.mode = m;
    dBtn.classList.toggle('on', m === 'double');
    tBtn.classList.toggle('on', m === 'triple');
  };
  const grid = el('div', { class: 'padgrid7' });
  const keys = [...Array.from({ length: 20 }, (_, k) => k + 1), 25];
  for (const n of keys) {
    grid.append(el('button', {
      class: 'padkey num' + (n === 25 ? ' bullkey' : ''),
      onclick: () => {
        const m = session.padMode;
        if (n === 25 && m === 'triple') { toast(L('Triple 25 gibt es nicht', 'There is no Triple 25')); return; }
        // Modus VOR dem Wurf zuruecksetzen: der Wurf rendert das Pad evtl. neu (Spielerwechsel)
        if (m !== 'single') setMode('single');
        firePad(session, view, () => n === 25 ? padSpecial(m === 'double' ? 'bull' : '25') : padThrow(m, n));
      }
    }, n === 25 ? '25' : String(n)));
  }
  const missBtn = el('button', { class: 'padkey act miss num', onclick: () => { setMode('single'); firePad(session, view, () => padSpecial('miss')); } }, '0');
  const dBtn = el('button', { class: 'padkey act dbl' + (session.padMode === 'double' ? ' on' : ''), onclick: () => { buzz(HAPTIC.tap); setMode(session.padMode === 'double' ? 'single' : 'double'); } }, 'DOUBLE');
  const tBtn = el('button', { class: 'padkey act trp' + (session.padMode === 'triple' ? ' on' : ''), onclick: () => { buzz(HAPTIC.tap); setMode(session.padMode === 'triple' ? 'single' : 'triple'); } }, 'TRIPLE');
  const backBtn = el('button', { class: 'padkey act back', 'aria-label': L('Letzten Dart zurücknehmen', 'Undo last dart'), onclick: () => undo(session) }, icon('i-backspace'), el('span', { class: 'back-l' }, L('Zurück', 'Undo')));
  const actions = el('div', { class: 'padact' }, missBtn, dBtn, tBtn, backBtn);
  pad.dataset.rows = '4';
  pad.append(grid, actions);
}

function firePad(session, view, makeThr) {
  doThrow(session, makeThr(), { rerenderView: () => renderX01Game(view) });
}

function showBoardOverlay(session) {
  const host = document.getElementById('boardoverlay');
  if (!host) return;
  host.innerHTML = '';
  const sheet = el('div', { class: 'sheet' },
    el('div', { class: 'sheet-head' },
      el('span', { class: 'kicker', style: 'margin:0' }, L('Dartboard, Tap zählt sofort', 'Dartboard, tap scores immediately')),
      el('button', { class: 'gbtn', onclick: () => { host.innerHTML = ''; } }, icon('i-x'))),
    buildBoard({
      onThrow: (seg) => {
        host.innerHTML = '';
        doThrow(session, makeThrow(seg.kind, seg.number), { rerenderView: () => renderX01Game(document.getElementById('view')) });
      }
    })
  );
  host.append(sheet);
}

/* ---- Zeichnen ---- */
// KAY 02.12.: Banner = noetige Kombinationen (Haupt-Route + Alternativen)
// KAY 10.12.: Banner aus dem SPIELZUSTAND (Spieler am Zug) — sofort nach jedem Dart,
// damit die Kombination sichtbar ist, sobald man im Aus ist.
function paintCheckoutBanner(view, st) {
  const co = view.querySelector('#coline');
  if (!co) return;
  co.innerHTML = '';
  if (st.finished || !st.doubleOut) return;
  const i = st.current, rest = st.leg.remaining[i];
  if (!(rest >= 2 && rest <= 170)) return;
  const dartsLeft = 3 - st.leg.visit.length;
  paintBanner(view, rest, dartsLeft, matchPoint(st, i), st.players[i].name);
}

function paintBanner(view, rest, dartsLeft, forMatch, who = '') {
  const co = view.querySelector('#coline');
  if (!co) return;
  co.innerHTML = '';
  const routes = checkoutAlternatives(rest, dartsLeft, 3);
  if (routes.length) {
    co.append(
      el('span', { class: 'co-label' }, (who ? who.toUpperCase() + ' · ' : '') + L('AUS ', 'OUT ') + rest),
      el('div', { class: 'co-body' },
        el('div', { class: 'co-main' }, el('span', { class: 'co-route num' }, routes[0].join(' ')), forMatch ? el('span', { class: 'co-match' }, L('für das Spiel', 'for the match')) : null),
        routes.length > 1 ? el('div', { class: 'co-alt num' }, L('oder ', 'or ') + routes.slice(1).map(r => r.join(' ')).join('  ·  ')) : null
      )
    );
    preloadForRest(rest);
  }
}

function scorecircle(i, rest, scored, st, restTickMemo) {
  const C = 163.4;
  const off = st.start > 0 ? (C * rest / st.start).toFixed(1) : C;
  const wrap = el('div', { class: 'sb-circle num' + (restTickMemo[i] !== rest ? ' tick' : '') });
  wrap.innerHTML =
    '<svg viewBox="0 0 60 60">' +
    '<defs><linearGradient id="rg' + i + '" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e46a6a"/><stop offset="1" stop-color="#c94343"/></linearGradient></defs>' +
    '<circle class="ring-track" cx="30" cy="30" r="26" fill="none" stroke="#353a3e" stroke-width="2.6"/>' +
    '<circle class="ring-prog" cx="30" cy="30" r="26" fill="none" stroke="url(#rg' + i + ')" stroke-width="3.2" stroke-linecap="round" stroke-dasharray="' + C + '" stroke-dashoffset="' + off + '"/>' +
    '</svg>';
  wrap.appendChild(el('span', { class: 'sb-circle-num' }, String(rest)));
  return wrap;
}

// KAY 05.12.: Trefferbild des Spielers, der dran ist, NUR aus dem laufenden Spiel (Kay-Wunsch)
function heatCounts(session, i) {
  const c = {};
  for (const t of session.state.throws[i] || []) if (t.c && t.k !== 'sum' && t.k !== 'miss') c[t.c] = (c[t.c] || 0) + 1;
  return c;
}

// KAY 05.12.: Zahlen des laufenden Spiels fuer den Spieler am Zug (neben dem Trefferbild)
function miniStats(st, i) {
  const vs = st.visits.filter(v => v.p === i);
  const avg = averages(st, i).match;
  const f = (v) => v != null ? fmtDec(v) : '–';
  return [
    // KAY 12.12.: Spiel-Ø steht schon gross darueber, hier stattdessen die geworfenen Darts
    ['60+', String(vs.filter(v => v.points >= 60 && v.points < 100).length)],
    [L('Beste', 'Best'), vs.length ? String(Math.max(...vs.map(v => v.points))) : '–'],
    ['100+', String(vs.filter(v => v.points >= 100 && v.points < 140).length)],
    ['140+', String(vs.filter(v => v.points >= 140 && v.points < 180).length)],
    ['180', String(vs.filter(v => v.points === 180).length)],
    [L('Doppel', 'Doubles'), (() => { const a = vs.reduce((n, v) => n + (v.atDouble || 0), 0); const h = vs.filter(v => v.hit).length; return a ? `${h}/${a}` : '–'; })()]
  ];
}
function statGrid(st, i) {
  return el('div', { class: 'mb-grid' }, ...miniStats(st, i).map(([k, v, cls]) =>
    el('div', { class: 'mb-cell' + (cls ? ' ' + cls : '') }, el('b', { class: 'num' }, v), el('span', {}, k))));
}

function paintMiniboard(view, session) {
  const mb = view.querySelector('#miniboard');
  if (!mb) return;
  const st = session.state;
  const i = st.finished ? 0 : st.current;
  const avg = averages(st, i).match;
  const f = (v) => v != null ? fmtDec(v) : '–';
  const counts = heatCounts(session, i);
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  const board = buildHeatmap(counts, { size: 200, labelSize: 26 }); // KAY 10.12.: Scheiben-Zahlen lesbar
  board.removeAttribute('width');
  board.classList.add('mb-svg');
  mb.replaceChildren(
    board,
    el('div', { class: 'mb-cap' },
      el('span', { class: 'mb-name' }, st.players[i].name),
      // KAY 10.12.: Match-Average gross ueber dem Trefferbild (ganze Partie, alle Legs)
      // KAY 13.12.: vor dem ersten Wurf statt leerem "-" den bisherigen Schnitt als Ziel zeigen
      (() => {
        if (avg != null) return el('div', { class: 'mb-avg' }, el('b', { class: 'num' }, f(avg)), el('span', {}, L('Ø pro 3 Darts im ganzen Spiel', 'Match 3-dart avg')));
        let prev = null;
        try { const ps = computePlayerStats(store.state.games || [], st.players[i].name); prev = ps && ps.avg3 != null ? ps.avg3 : null; } catch (e) { prev = null; }
        return prev != null
          ? el('div', { class: 'mb-avg pre' }, el('b', { class: 'num' }, fmtDec(prev)), el('span', {}, L('Dein Ø bisher. Schlag ihn!', 'Your avg so far. Beat it!')))
          : el('div', { class: 'mb-avg pre' }, el('b', {}, L('Los geht\'s', 'Game on')), el('span', {}, L('Dein erster Schnitt entsteht ab dem ersten Wurf', 'Your average starts with the first dart')));
      })(),
      el('span', { class: 'mb-sub num' }, total ? L(`Dieses Spiel · ${total} ${total === 1 ? 'Dart' : 'Darts'}`, `This match · ${total} ${total === 1 ? 'dart' : 'darts'}`) : L('Trefferbild entsteht beim Werfen', 'Hit map builds as you throw')),
      statGrid(st, i))
  );
  fitMiniboard(mb);
}

// KAY 17.12.: Mini-Statistik passt sich der freien Hoehe an statt abgeschnitten zu werden
// (Ø 35,3 oben / 140+-Zeile unten waren auf dem OnePlus halb weg). Stufen bis es passt.
const FIT_STUFEN = ['fit1', 'fit2', 'fit3'];
function fitMiniboard(mb) {
  const run = () => {
    const cap = mb.querySelector('.mb-cap');
    if (!cap || !mb.isConnected || mb.clientHeight === 0) return;
    mb.classList.remove(...FIT_STUFEN);
    for (const k of FIT_STUFEN) {
      if (cap.scrollHeight <= mb.clientHeight + 1 && cap.scrollWidth <= cap.clientWidth + 1) break;
      mb.classList.add(k);
    }
  };
  run();
  requestAnimationFrame(run);
  if (!mb.__fitRO && typeof ResizeObserver !== 'undefined') {
    let last = 0;
    mb.__fitRO = new ResizeObserver(() => { const h = mb.clientHeight; if (Math.abs(h - last) > 2) { last = h; run(); } });
    mb.__fitRO.observe(mb);
  }
}

function openHeatOverlay(session) {
  const old = document.getElementById('heatoverlay');
  if (old) { old.remove(); return; }
  const st = session.state;
  const i = st.finished ? 0 : st.current;
  const counts = heatCounts(session, i);
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  const board = buildHeatmap(counts, { size: 300 });
  board.removeAttribute('width');
  board.classList.add('ho-svg');
  const ov = el('div', { class: 'heatoverlay', id: 'heatoverlay', role: 'dialog', 'aria-label': L('Trefferbild', 'Hit Map'), onclick: () => ov.remove() },
    el('div', { class: 'ho-card' },
      el('div', { class: 'ho-head' }, el('span', { class: 'mb-name' }, st.players[i].name), el('span', { class: 'mb-sub num' }, total ? L(`Dieses Spiel · ${total} ${total === 1 ? 'Dart' : 'Darts'}`, `This match · ${total} ${total === 1 ? 'dart' : 'darts'}`) : L('Noch keine Treffer in diesem Spiel', 'No hits in this match yet'))),
      board,
      statGrid(st, i),
      el('div', { class: 'ho-hint' }, L('Tippen zum Schließen', 'Tap to close'))));
  document.body.append(ov);
}

function paintGame(view, session) {
  const st = session.state;
  const cards = view.querySelector('#scorecards');
  if (!cards) return;
  cards.innerHTML = '';

  st.players.forEach((p, i) => {
    const rest = st.leg.remaining[i];
    const turn = st.current === i && !st.finished;
    const darts = st.throws[i].length;
    const avgs = averages(st, i); // KAY: 2 Averages — Leg + Match (11.11.)
    const fmtA = (v) => v != null ? fmtDec(v) : '–';
    const color = PLAYER_COLORS[i % PLAYER_COLORS.length];
    const legBoxes = [];
    for (let l = 0; l < st.firstTo; l++) legBoxes.push(el('span', { class: 'legbox' + (l < st.legsWon[i] ? ' won' : '') }));
    // KAY-NEU: Sets-Chips neben den Leg-Chips (nur im Sets-Modus)
    const setChipsUi = st.setsTo ? [el('span', { class: 'setsbox' },
      ...Array.from({ length: st.setsTo }, (_, s) => el('span', { class: 'legbox setbox' + (s < st.setsWon[i] ? ' won set' : ' set') }))) ] : [];
    const lastVisits = st.visits.filter(v => v.p === i);
    const lv = lastVisits[lastVisits.length - 1];
    const scored = Math.max(0, st.start - rest);
    // KAY 02.12.: Kombi-Zeile pro Karte, sobald Rest im Aus (immer sichtbar, auch bei 3-4 Spielern)
    const coRoute = (!st.finished && st.doubleOut && rest >= 2 && rest <= 170) ? suggestCheckout(rest, 3) : null;
    // KAY: Würfe-Zellen — aktiver Spieler: aktuelle Visit, sonst letzte abgeschlossene Visit
    const throwCodes = turn
      ? st.leg.visit.slice()
      : (lv && Array.isArray(lv.codes) ? lv.codes.slice(-3) : []);
    while (throwCodes.length < 3) throwCodes.push('');
    // KAY 05.12. v3: Score-Zeile im Tabellen-Stil: links grosser Rest-Ring + Name,
    // rechts oben die 3 Wuerfe, darunter Legs | Sets | Match-Ø | Letzte Aufnahme.
    const stat = (label, value, cls = '') => el('div', { class: 'pc-stat ' + cls }, el('b', { class: 'num' }, value), el('span', {}, label));
    cards.append(el('div', { class: 'pc-row' + (turn ? ' active' : ' dim'), style: `--pc:${color}` },
      el('div', { class: 'pc-left' },
        scorecircle(i, rest, scored, st, restTickMemo),
        el('div', { class: 'pc-name' }, p.name)
      ),
      el('div', { class: 'pc-throws' }, ...throwCodes.map(code => el('span', { class: 'pc-t num' + (code ? ' on' : '') }, code))),
      el('div', { class: 'pc-stats' },
        stat('Legs', String(st.legsWon[i])),
        st.setsTo ? stat('Sets', String(st.setsWon[i])) : null,
        // KAY 10.12.: IMMER Leg-Ø + geworfene Darts dieses Legs (Match-Ø steht an der Scheibe)
        stat(L('Leg-Ø', 'Leg Avg'), fmtA(avgs.leg), 'avg'),
        stat('Darts', String(st.leg.dartsInLeg[i]))
      )
    ));
    restTickMemo[i] = rest;
  });
  // KAY 05.12. v3: Statuszeile ueber dem Tastenfeld: Runde, wer dran ist, Checkout-Weg
  const sl = view.querySelector('#statusline');
  if (sl) {
    const cur = st.current;
    const runde = st.visits.filter(v => v.p === cur && v.leg === st.leg.legNo).length + 1;
    const restC = st.leg.remaining[cur];
    const co = (!st.finished && st.doubleOut && restC >= 2 && restC <= 170) ? suggestCheckout(restC, 3 - st.leg.visit.length) : null;
    sl.replaceChildren(
      st.finished ? el('span', {}, L('Spiel beendet', 'Match finished')) : el('span', {}, L(`Runde ${runde} · `, `Round ${runde} · `), el('b', {}, st.players[cur].name), (!co && st.doubleOut && restC > 170) ? '' : L(' ist dran', ' to throw')),
      !co ? el('span', { class: 'sl-co num' }, st.doubleOut && restC > 170 ? L((restC - 170) + ' bis Finish-Zone', (restC - 170) + ' to finish zone') : '') : ''
    );
  }
  paintCheckoutBanner(view, st);
  paintMiniboard(view, session);
  const hov = document.getElementById('heatoverlay'); if (hov) { hov.remove(); openHeatOverlay(session); }
  // KAY 05.12.: Kartenhoehe aendert sich im Spiel (KPI-Zeile, CO-Zeile) -> Tasten neu einpassen
  // KAY 17.12.: SOFORT (synchron) einpassen - per rAF allein wurde ein Zwischenbild gemalt,
  // das Tastenfeld sprang kurz um ~90 px. rAF bleibt als Nachregler.
  if (view.isConnected) { fitGameScreen(); const mbx = view.querySelector('#miniboard'); if (mbx && mbx.style.display !== 'none') fitMiniboard(mbx); }
  requestAnimationFrame(() => fitGameScreen());
}

/* ---- Wurf: sofort, Caller + Haptik + Gross-Momente ---- */
// Match-Point (fuer "for the match"-Ansage): ohne Sets = Leg-Point zum Match;
// mit Sets = nur wenn DIESER Leg-Gewinn auch das MATCH entscheidet.
function matchPoint(st, p) {
  if (st.setsTo) return st.setsWon[p] === Math.ceil(st.setsTo / 2) - 1 && st.legsWon[p] === st.firstTo - 1;
  return st.legsWon[p] === st.firstTo - 1;
}

function doThrow(session, t, { rerenderView } = {}) {
  // Verzoegertes Neuzeichnen (Wechsel-Pause) nur, solange der Spiel-Tab noch offen ist:
  // sonst malt der Timer das Spiel in Training/Statistik hinein.
  if (rerenderView) {
    const rv = rerenderView;
    rerenderView = () => { const n = location.hash.replace(/^#\/?/, '').split('/')[0]; if (!n || n === 'play') rv(); };
  }
  const st = session.state;
  pushSnapshot(session.snapshots, st);
  // MURMEL-FIX: laufende Ansage zu Ende spielen, nur WARTENDE verwerfen (früher:
  // clearQueue pausierte mitten im Satz -> abgeschnittene Fragmente = "Gebrabbel").
  if (session._turnHoldTimer) { clearTimeout(session._turnHoldTimer); session._turnHoldTimer = null; }
  flushPending();
  buzz(HAPTIC.tap);

  const p = st.current;
  const restBefore = st.leg.remaining[p];
  const visitBefore = st.leg.visit.slice(); // Wuerfe der laufenden Aufnahme vor diesem Dart
  const legVisitStartBefore = st.leg.visitStart;
  const dartsInVisit = st.leg.visit.length;
  const forMatch = matchPoint(st, p);
  const ev = applyDart(st, t);
  store.save();
  // KAY 04.12.: Stille pro Dart — Ansage nur nach 3 Wuerfen (callVisitEnd, Summe via visitSequence).

  const restAfter = st.leg.remaining[p];
  const visitDartsNow = st.leg.visit.length;
  const visitPoints = ev.type === 'bust' ? 0 : (legVisitStartBefore != null ? legVisitStartBefore - restAfter : restBefore - restAfter);
  const segLabel = t.k === 'bull' ? 'bull' : t.k === 'outer' ? '25' : (t.k[0] + t.n);
  session.visitLabels = session.visitLabels || [];
  session.visitLabels.push(segLabel);

  // 3. PILL SOFORT (Kays Hard-Stopp): applyDart leert st.leg.visit beim Turn — ohne
  // dieses Live-Paint wuerde die 3. Wurfzahl NIE erscheinen (DOM stammt vom Rerender
  // des Vor-Darts). Zeichne die 3 Pills aus den visitLabels, BEVOR der Hold laeuft.
  if (rerenderView && (ev.type !== 'ok') && (ev.type !== 'noin')) {
    // KAY 05.12. v3: Die 3 Wuerfe stehen jetzt IN der Spielerzeile (kein Extra-Balken,
    // der das Tastenfeld verschiebt). Waehrend des Holds die Zellen der aktiven Zeile fuellen.
    try {
      const row = view.querySelectorAll('.pc-row')[p];
      const cells = row ? row.querySelectorAll('.pc-t') : [];
      const codes = [...visitBefore, t.c].slice(0, 3);
      cells.forEach((c, k) => { c.textContent = codes[k] || ''; c.classList.toggle('on', !!codes[k]); });
    } catch (e) { /* egal */ }
    // Checkout-Hinweis nach dem 3. Dart in die Statuszeile (kein Layout-Sprung)
    const restEnd = (ev.type === 'bust') ? restBefore : restAfter;
    const slco = view.querySelector('#statusline .sl-co');
    if (slco) slco.textContent = '';
    if (ev.type === 'bust') {
      const sl = view.querySelector('#statusline'); if (sl) sl.firstChild.textContent = L('Bust, keine Punkte', 'Bust, no score');
    }
    paintCheckoutBanner(view, st); // KAY 10.12.: Kombination sofort (auch waehrend der Visit-Haltezeit)
    void forMatch;
  }

  if (ev.type === 'bust') {
    buzz(HAPTIC.bust);
    flashBig('BUST', 'bust');
  } else if (visitPoints === 180 && visitDartsNow === 3) {
    buzz(HAPTIC.oneEighty);
    flashBig('180', 'one80', 'ONE HUNDRED AND EIGHTY!');
  } else if (visitPoints >= 100 && visitDartsNow === 3) {
    flashBig(String(visitPoints), 'hundreds');
  }
  // KAY 04.12.: Einzel-Dart-Zahlen sind weg — Ansage nur am Visit-Ende (Summe).

  if (ev.type === 'ok') {
    // KAY 02.12.: callDoubleRequired ('You require double...') WEG. Nur Clip-Vorladen bleibt (harmlos).
    preloadForRest(st.leg.remaining[st.current]);
  }
  if (ev.type === 'turn' || ev.type === 'noin' || ev.type === 'bust' || ev.type === 'leg' || ev.type === 'match') {
    const visit180 = visitPoints === 180 && !ev.type.includes('bust');
    // KAY 02.12.: Momente am Visit-Ende (gay/Beleidigung/180/Bust/Din) — Rest/Checkout-Ansage ist weg.
    callVisitEnd({
      bust: ev.type === 'bust', visit180, labels: session.visitLabels, points: visitPoints, noin: !st.leg.started[p],
      rest: ev.type === 'bust' ? restBefore : null // 'No score! You stay on <rest>'
    });
    session.visitLabels = [];
  }
  if (ev.type === 'set') {
    // KAY-NEU: Set-Gewinn — Animation + "Set!"-Ansage mit Setstand
    buzz(HAPTIC.gameShot);
    flashBig('SET!', 'gameshot', `${st.players[p].name} ${st.setsWon[0]}-${st.setsWon[1] ?? 0} in Sets`);
    callSetWon(st.setsWon[p], 1 - st.setsWon[p]);
    // KAY 17.12.: nach dem SET-Flash die Satz-Tafel (Tippen = weiter, Spiel laeuft dahinter weiter)
    const lastEv = st.legEvents[st.legEvents.length - 1];
    if (lastEv && lastEv.set) setTimeout(() => { try { if (location.hash.startsWith('#/play') && store.state.session === session) showSetSummary(st, lastEv.set, p); } catch (e) {} }, 1900);
  }
  if (ev.type === 'leg' || ev.type === 'match') {
    if (legVisitStartBefore === 170) callBigFish();
    const oppLegs = st.players.length > 1 ? Math.max(...st.legsWon.filter((_, i) => i !== p)) : 0;
    buzz(HAPTIC.gameShot);
    callGameShot(st.legsWon[p], oppLegs, ev.type === 'match');
    flashBig('GAME SHOT', 'gameshot', ev.type === 'match'
      ? st.players[p].name + L(' gewinnt das Spiel', ' wins the match') + (st.setsTo ? ` ${st.setsWon[0]}-${st.setsWon[1] ?? 0} ` + L('in Sets', 'in sets') : '')
      : st.players[p].name + ' · ' + (legFlashLine(st, st.legEvents[st.legEvents.length - 1]?.legNo) || L((ev.darts || '?') + ' Darts', (ev.darts || '?') + ' darts')));
  }
  if (ev.type === 'match') {
    // Play-Review: native entscheidet nach einigen Spielen, ob es fragt (nie im Browser).
    nativeMatchFinished();
    // KAY-NEU: Rekorde pruefen (Avg/Checkout/180er gegen bisherigen Bestand)
    const winnerName = st.players[p].name;
    let broken = [];
    try {
      const record = buildX01GameRecord(st, { id: session.id || st.id, date: new Date().toISOString() });
      const fresh = (record.results || []).find(r => r.player === winnerName);
      const gamesWithout = store.state.games.filter(g => g.id !== (session.id || st.id));
      broken = newRecordsBroken(gamesWithout, winnerName, fresh);
    } catch (e) { /* Rekord-Check darf das Spiel nie brechen */ }
    if (broken.length) {
      buzz(HAPTIC.oneEighty);
      flashBig(L('NEUER REKORD!', 'NEW RECORD!'), 'record', broken.map(b => b.label).join('  ·  '));
      goldBurst();
      callWhatPerformance();
    } else {
      goldBurst();
    }
    // Match-Moment SICHTBAR lassen (Flash + Rest), dann nahtlos in die Auswertung
    clearTimeout(session._turnHoldTimer);
    session._turnHoldTimer = setTimeout(() => { session._turnHoldTimer = null; finishSession(session, false, ev); }, broken.length ? 2200 : 1800);
    return ev;
  }

  if (rerenderView) {
    if (ev.type === 'set' || ev.type === 'leg') {
      // SET!/GAME-SHOT-Flash + 3. Dart stehen lassen: min 1,6 s oder bis Ansage grob fertig
      const hold = Math.max(1600, callerBusyMs());
      clearTimeout(session._turnHoldTimer);
      session._turnHoldTimer = setTimeout(() => { session._turnHoldTimer = null; rerenderView(); }, hold);
    } else if (ev.type === 'turn' || ev.type === 'noin' || ev.type === 'bust') {
      // DRITTE ZAHL SICHTBAR (Kays Test): Pills + Visit-Score stehen lassen —
      // mindestens 1,2 s ODER bis der Caller-Satz fertig ist (was länger ist).
      const hold = turnHoldMs(callerBusyMs());
      clearTimeout(session._turnHoldTimer);
      session._turnHoldTimer = setTimeout(() => { session._turnHoldTimer = null; rerenderView(); }, hold);
    } else {
      clearTimeout(session._turnHoldTimer);
      rerenderView();
    }
  }
  return ev;
}

// Vollbild-Moment (180 / Game Shot / Bust / 100+)
function flashBig(text, kind, sub = null) {
  const host = document.getElementById('bigevent');
  if (!host) return;
  host.innerHTML = '';
  const box = el('div', { class: 'bigevent ' + kind },
    el('div', { class: 'bigevent-text display' }, text),
    sub ? el('div', { class: 'bigevent-sub' }, sub) : ''
  );
  host.append(box);
  setTimeout(() => { if (host.firstChild === box) host.innerHTML = ''; }, kind === 'gameshot' ? 1500 : 1100);
}

// Edler Gold-Burst (wenige grosse Splitter, kurz) bei Spiel-/Set-Gewinn
function goldBurst() {
  const host = document.getElementById('bigevent');
  if (!host) return;
  const layer = el('div', { class: 'goldburst' });
  for (let i = 0; i < 14; i++) {
    const a = (Math.PI * 2 * i) / 14 + Math.random() * 0.4;
    const dist = 90 + Math.random() * 160;
    layer.append(el('i', { style: `--dx:${Math.cos(a) * dist}px;--dy:${Math.sin(a) * dist - 40}px;--rot:${Math.round(Math.random() * 260 - 130)}deg;--d:${Math.round(Math.random() * 120)}ms` }));
  }
  host.append(layer);
  setTimeout(() => { if (layer.parentNode === host) layer.remove(); }, 1400);
}

// KAY 13.12.: Fokus-Karte fuer Cricket/Halve-It/Killer: fuellt die freie Flaeche ueber dem Tastenfeld
// (Hoehe setzt fitGameScreen, bei zu wenig Platz bleibt sie versteckt)
function gFocus({ kicker, big, sub, darts = 0, dots = null }) {
  const pills = el('div', { class: 'gf-darts' });
  for (let i = 0; i < 3; i++) pills.append(el('span', { class: 'gf-dart' + (i < darts ? ' on' : '') }));
  const card = el('div', { class: 'gfocus', id: 'gfocus' },
    el('div', { class: 'gf-kicker' }, kicker),
    el('div', { class: 'gf-big num' }, big),
    sub ? el('div', { class: 'gf-sub' }, sub) : null,
    pills);
  if (dots) {
    const row = el('div', { class: 'gf-dots' });
    dots.forEach(d => row.append(el('span', { class: 'gf-dot ' + d })));
    card.append(row);
  }
  return card;
}

function undo(session) {
  const prev = popSnapshot(session.snapshots);
  if (!prev) return toast(L('Nichts zum Rückgängigmachen', 'Nothing to undo'));
  session.state = prev;
  store.save();
  clearQueue();
  buzz(HAPTIC.tap);
  rerender();
}

// KAY: Erkanntes Board-Raster uebers Kamerabild zeichnen (Erfolgskontrolle)
// KAY: KORREKTUR MIT LERNEN - wenn die Automatik falsch gezählt hat, tippt Kay auf
// die ECHTE Pfeilspitze. Die App zaehlt das richtige Feld UND fuehrt die Kalibrierung
// daempfig nach (rot + rx/ry), damit der naechste Wurf von selbst stimmt.
function zeigeKorrekturBanner(session, view, seg, punkt) {
  const korrektur = el('div', { style: 'position:fixed;left:50%;transform:translateX(-50%);bottom:86px;z-index:60;background:var(--red-deep);border:1px solid var(--red);border-radius:12px;padding:10px 16px;font-weight:900;font-size:14px;color:#fff;box-shadow:0 10px 30px rgba(0,0,0,.5)' },
    el('span', {}, `${seg.label} GEZÄHLT, falsch? `),
    el('button', { class: 'btn small', onclick: () => {
      korrektur.remove();
      const v = document.querySelector('#camhost video');
      if (!v || !camCalRef()) { undo(session); toast('Zurückgenommen - bitte manuell tippen'); return; }
      const hinweis = document.getElementById('camHinweis');
      if (hinweis) { hinweis.textContent = '🔧 KORREKTUR: Auf die ECHTE Pfeilspitze tippen'; hinweis.style.borderColor = 'var(--red)'; }
      toast('KORREKTUR: Auf die echte Pfeilspitze tippen');
      starteKorrekturTap(v, (p) => {
        const soll = segVonPixel(p.x, p.y, camCalRef());
        if (hinweis) { hinweis.textContent = '👆 TIPP JETZT auf deinen Treffer'; hinweis.style.borderColor = 'var(--green)'; }
        if (!soll) { toast('Außerhalb der Scheibe - Zahl bitte manuell tippen'); return; }
        undo(session);
        firePad(session, view, () => makeThrow(soll.k === 'outer' ? 'outer' : soll.k, soll.n));
        toast('Korrigiert: ' + soll.label);
        if (punkt && Number.isFinite(punkt.x)) {
          const calNeu = lerneAusKorrektur(punkt.x, punkt.y, soll.k === 'outer' ? 'outer' : soll.k, soll.n, camCalRef());
          if (calNeu) {
            setCal(calNeu); saveCal();
            try { zeichneBoardOverlay(v, calNeu); } catch (e) {}
            toast('Kalibrierung gelernt (' + (calNeu.gelernt || 1) + '. Korrektur)');
          }
        }
      });
    } }, 'korrigieren'));
  document.body.append(korrektur);
  setTimeout(() => korrektur.remove(), 6000);
}

function zeichneBoardOverlay(videoEl, cal) {
  let c = document.getElementById('camoverlay');
  if (!c) {
    c = el('canvas', { id: 'camoverlay', style: 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:4' });
    videoEl.parentElement.append(c);
  }
  const box = videoEl.getBoundingClientRect();
  c.width = box.width; c.height = box.height;
  const ctx = c.getContext('2d');
  const ow = videoEl.offsetWidth, oh = videoEl.offsetHeight;
  const zoom = leseAnsichtsZoom(videoEl);
  const sc = Math.min(ow / videoEl.videoWidth, oh / videoEl.videoHeight);
  const dispScale = sc * zoom;
  const vx = (ow - videoEl.videoWidth * sc) / 2 * zoom + (box.width - ow * zoom) / 2;
  const vy = (oh - videoEl.videoHeight * sc) / 2 * zoom + (box.height - oh * zoom) / 2;
  const X = px => vx + px * dispScale, Y = py => vy + py * dispScale;
  ctx.clearRect(0, 0, c.width, c.height);
  ctx.strokeStyle = 'rgba(70,196,122,.95)';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 4]);
  // Aussenkreis + Bull + Bull25
  ctx.beginPath(); ctx.arc(X(cal.cx), Y(cal.cy), cal.r * dispScale, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath(); ctx.arc(X(cal.cx), Y(cal.cy), cal.r * dispScale * 0.094, 0, Math.PI * 2); ctx.stroke();
  // 20 Sektorenlinien (20er oben)
  ctx.strokeStyle = 'rgba(70,196,122,.45)';
  for (let i = 0; i < 20; i++) {
    const a = (i * 18 - 9) * Math.PI / 180;
    ctx.beginPath();
    ctx.moveTo(X(cal.cx), Y(cal.cy));
    ctx.lineTo(X(cal.cx + Math.sin(a) * cal.r), Y(cal.cy - Math.cos(a) * cal.r));
    ctx.stroke();
  }
  // KAY: Raster bleibt DAUERHAFT sichtbar (mit-zoomend via redraw-Aufruf)
  window.__boardRedraw = () => { try { zeichneBoardOverlay(v, camCalRef()); } catch (e) {} };
}


// KAY: Kamerabereich KOMPLETT (vom Spielstart UND vom Kamera-Button im laufenden Spiel)
function baueKameraBereich(session, view) {
  const h = document.getElementById('camhost') || (() => {
    const hh = el('div', { id: 'camhost', style: 'position:fixed;top:0;left:0;right:0;height:55vh;z-index:30;background:#141719;padding:6px 8px 4px;box-sizing:border-box' });
    document.body.append(hh);
    const vg = document.querySelector('.view-game');
    if (vg) { vg.style.paddingTop = 'calc(55vh + 10px)'; vg.style.minHeight = '0'; vg.style.height = 'auto'; }
    return hh;
  })();
  if (h.dataset.komplett !== '1') {
    h.dataset.komplett = '1';
    const camHinweis = el('div', { id: 'camHinweis', style: 'position:absolute;bottom:64px;left:50%;transform:translateX(-50%);background:rgba(7,11,9,.92);border:1px solid var(--green);padding:10px 22px;border-radius:12px;font-size:16px;font-weight:900;color:#fff;z-index:5;letter-spacing:.04em;white-space:nowrap;box-shadow:0 8px 24px rgba(0,0,0,.6);animation:camPulse 1.2s ease-in-out infinite' }, '👆 TIPP JETZT auf deinen Treffer');
    const hatKalib = !!store.state.settings.cameraCal;
    camHinweis.textContent = hatKalib ? '👆 TIPP JETZT auf deinen Treffer' : '⚠ Erst kalibrieren: Profil → Kamera-Assistent';
    h.append(camHinweis);
    setTimeout(() => {
      const v = document.querySelector('#camhost video');
      if (v) {
        tapEingabeAnbinden(v, (seg) => {
          firePad(session, view, () => makeThrow(seg.k === 'outer' ? 'outer' : seg.k, seg.n));
          camHinweis.textContent = '✓ ' + seg.label + ' GESPEICHERT';
          camHinweis.style.animation = 'none';
          camHinweis.style.borderColor = 'var(--gold)';
          setTimeout(() => { camHinweis.textContent = '👆 TIPP JETZT auf deinen Treffer'; camHinweis.style.animation = ''; camHinweis.style.borderColor = 'var(--green)'; }, 1300);
        }, () => { camHinweis.textContent = 'KALIBRIEREN: Button unten drücken'; });
        if (camCalRef()) zeichneBoardOverlay(v, camCalRef());
      }
    }, 900);
  }
  return h;
}

// KAY 12.12.: eigener Sicherheits-Dialog (funktioniert in jeder WebView, verhindert versehentlichen Abbruch).
function showConfirmModal({ title, body, actions }) {
  document.querySelectorAll('.dp-modal-backdrop').forEach(n => n.remove());
  const close = () => {
    window.removeEventListener('keydown', onKey);
    backdrop.remove();
  };
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  const backdrop = el('div', {
    class: 'dp-modal-backdrop', role: 'dialog', 'aria-modal': 'true', 'aria-label': title,
    onclick: (e) => { if (e.target === backdrop) close(); }
  },
    el('div', { class: 'dp-modal' },
      el('h3', { class: 'dp-modal-title' }, title),
      body ? el('p', { class: 'dp-modal-body' }, body) : null,
      el('div', { class: 'dp-modal-actions' },
        ...actions.map(a => el('button', {
          type: 'button',
          class: 'btn wide ' + (a.kind || ''),
          onclick: () => { close(); a.onClick && a.onClick(); }
        }, a.label)))));
  document.body.append(backdrop);
  window.addEventListener('keydown', onKey);
}

function endEarly(onConfirmEnd) {
  const session = store.state.session;
  if (!session) return;
  const st = session.state || {};
  const names = (st.players || []).map(p => (p && typeof p === 'object' ? p.name : p)).filter(Boolean).join(' vs ');
  const parts = [];
  if (names) parts.push(names);
  if (st.setsTo && Array.isArray(st.setsWon)) parts.push('Sets ' + st.setsWon.join(':'));
  if (Array.isArray(st.legsWon) && st.legsWon.length > 1) parts.push('Legs ' + st.legsWon.join(':'));
  if (st.leg && Array.isArray(st.leg.remaining)) parts.push(L('Rest ', 'Left ') + st.leg.remaining.join(' : '));
  const detail = parts.length ? parts.join(' · ') + '. ' : '';
  showConfirmModal({
    title: L('Spiel wirklich beenden?', 'Really end this match?'),
    body: detail + L('Du kannst das Spiel auch parken und später genau hier weiterspielen.', 'You can also park the match and continue right here later.'),
    actions: [
      { label: L('Weiterspielen', 'Keep playing'), kind: 'primary' },
      {
        label: L('Parken & neues Spiel', 'Park & new match'),
        onClick: () => {
          parkActiveSession(store.state, uid);
          window.__DARTPRO_SESSION_ACTIVE = false;
          store.save();
          toast(L('Spiel geparkt. Du findest es oben bei Laufende Spiele.', 'Match parked. Find it under Open matches.'));
          if (location.hash !== '#/play/neu') location.hash = '#/play/neu'; else rerender();
        }
      },
      {
        label: L('Endgültig beenden', 'End match'),
        kind: 'danger',
        onClick: () => {
          if (typeof onConfirmEnd === 'function') onConfirmEnd();
          else finishSession(session, true);
        }
      }
    ]
  });
}

/* ---- Abschluss ---- */
export function finishSession(session, aborted, ev = null) {
  try { unmountCam(); } catch (e) {}
  window.__DARTPRO_SESSION_ACTIVE = false;
  const st = session.state;
  const date = session.date || new Date().toISOString();
  let record = null;
  if (session.type === 'x01') {
    record = buildX01GameRecord(st, { id: st.id || uid(), date });
    record.durationSec = Math.round((Date.now() - new Date(date).getTime()) / 1000);
    if (!(aborted && nothingThrown('x01', st, record))) { addGame(store.state, record); autoSync('game'); }
  } else if (session.type === 'killer') {
    record = {
      id: uid(), kind: 'killer', mode: 'killer',
      accountIds: st.accountIds || st.players.map(() => null),
      label: 'Killer',
      date,
      players: st.players.map(p3 => p3.name),
      results: st.players.map((p3, i) => ({ player: p3.name, won: st.winner === i, lives: st.lives[i], marks: st.marks[i] })),
      finished: st.finished,
      aborted
    };
    if (!(aborted && nothingThrown(session.type, st, record))) { addGame(store.state, record); autoSync('game'); }
  } else if (session.type === 'halveit') {
    record = {
      id: uid(), kind: 'halveit', mode: 'halveit',
      accountIds: st.accountIds || st.players.map(() => null),
      label: 'Halve-It',
      date,
      players: st.players.map(p2 => p2.name),
      results: st.players.map((p2, i) => ({ player: p2.name, won: st.winner === i, hits: st.hits[i], points: st.points[i] })),
      finished: st.finished,
      aborted
    };
    if (!(aborted && nothingThrown(session.type, st, record))) { addGame(store.state, record); autoSync('game'); }
  } else {
    record = {
      id: uid(), kind: session.type === 'cricket' ? 'cricket' : 'cutthroat', mode: st.mode,
      accountIds: st.accountIds || st.players.map(() => null),
      label: st.mode === 'cutthroat' ? 'Cut-Throat' : 'Cricket',
      date,
      players: st.players.map(p => p.name),
      results: st.players.map((p, i) => ({ player: p.name, won: st.winner === i, marks: st.marks[i], points: st.points[i] })),
      finished: st.finished,
      aborted
    };
    if (!(aborted && nothingThrown(session.type, st, record))) { addGame(store.state, record); autoSync('game'); }
  }
  if (store.state.session === session) store.state.session = null;
  store.save();
  clearQueue();
  if (session.type === 'x01' && st && st.players) {
    // KAY 17.12.: volle Match-Auswertung im TV-Stil (Statistik, Leg fuer Leg, Verteilung, Abend)
    try {
      renderMatchResult(document.getElementById('view'), {
        state: st, record, games: store.state.games, aborted,
        onNew: () => { location.hash = '#/play'; rerender(); },
        onStats: () => { location.hash = '#/stats'; rerender(); }
      });
      return;
    } catch (e) { console.error('Match-Auswertung', e); }
  }
  showResultDialog(record, aborted, ev);
  // KAY 17.12.: Treffer pro Zahl auch nach Cricket (nur wo Einzelwuerfe erfasst sind)
  try {
    const hs = hitsForMatch(st);
    const acts = document.querySelector('.view-result .res-actions');
    if (hs && acts) acts.before(hs);
  } catch (e) { /* Auswertung darf nie brechen */ }
}

function showResultDialog(record, aborted) {
  // KAY 13.12.: Spielende neu: klare Sieger-Karte, Kennzahlen je Spieler als Raster, "Neues Spiel" als Hauptaktion
  const view = document.getElementById('view');
  view.innerHTML = '';
  view.className = 'view view-result';
  const winner = record.results?.find(r => r.won);
  const x01 = record.kind === 'x01';
  const pct = (h, a) => a ? Math.round(h / a * 100) + '%' : '-';
  const legs = x01 && record.results.length > 1 ? record.results.map(r => r.legsWon ?? 0).join(':') + L(' Legs', ' legs') : '';
  const sub = [record.label, legs].filter(Boolean).join(' · ');
  const hero = el('div', { class: 'res-hero' },
    el('div', { class: 'res-cup' }, icon('i-trophy')),
    el('div', { class: 'res-kicker' }, aborted ? L('Spiel abgebrochen und gewertet', 'Match ended and saved') : 'Game Shot'),
    el('h1', { class: 'res-title' }, winner ? winner.player + L(' gewinnt', ' wins') : L('Ergebnis', 'Result')),
    sub ? el('div', { class: 'res-sub' }, sub) : null);
  const cards = record.results.map(r => {
    const head = el('div', { class: 'res-phead' },
      el('span', { class: 'res-name' }, r.player),
      r.won ? el('span', { class: 'res-badge' }, L('Sieg', 'Win')) : null);
    if (!x01) {
      return el('div', { class: 'res-card' + (r.won ? ' won' : '') }, head,
        el('div', { class: 'res-big num' }, String(r.points ?? 0), el('small', {}, L(' Punkte', ' points'))));
    }
    const kpi = (v, l) => el('div', { class: 'res-kpi' }, el('b', { class: 'num' }, v), el('span', {}, l));
    return el('div', { class: 'res-card' + (r.won ? ' won' : '') }, head,
      el('div', { class: 'res-big num' }, r.avg3 != null ? fmtDec(r.avg3) : '-', el('small', {}, L(' Ø 3 Darts', ' 3-dart avg'))),
      el('div', { class: 'res-kpis' },
        kpi(String(r.darts ?? '-'), 'Darts'),
        kpi(pct(r.checkouts?.hits, r.checkouts?.attempts), 'Checkout'),
        kpi(String(r.counts?.c100 ?? 0), '100+'),
        kpi(String(r.counts?.c180 ?? 0), '180')));
  });
  view.append(
    hero,
    el('div', { class: 'res-cards' + (cards.length > 1 ? ' multi' : '') }, ...cards),
    el('div', { class: 'res-actions' },
      el('button', { class: 'btn primary wide', onclick: () => { location.hash = '#/play'; rerender(); } }, icon('i-target'), L('Neues Spiel', 'New Match')),
      el('button', { class: 'btn wide', onclick: () => { location.hash = '#/stats'; rerender(); } }, icon('i-chart'), L('Statistik ansehen', 'View Stats')))
  );
}

/* ---------------- Cricket (Pad 20..15 + Bull) ---------------- */
function renderKillerGame(view) {
  const session = store.state.session;
  const st = session.state;
  view.innerHTML = '';
  view.className = 'view view-game';
  const feldLabel = f => f === 25 ? 'BULL' : String(f);

  const top = el('div', { class: 'gtop' },
    el('button', { class: 'gbtn icon', title: L('Beenden', 'End match'), onclick: () => endEarly(() => {
      store.state.session = null; window.__DARTPRO_SESSION_ACTIVE = false; store.save(); rerender();
    }) }, icon('i-x')),
    el('span', { class: 'glabel' }, 'KILLER · ' + (st.phase === 'wahl' ? L('FELD-WAHL', 'PICK TARGET') : L('RUNDE', 'ROUND'))),
    el('span', { class: 'spacer' })
  );
  view.append(top);

  if (st.phase === 'wahl') {
    // 13.12.: Feld-Wahl komponiert statt leerer Riesenkarte: wer waehlt, wer hat was, Scheibe mit den freien Feldern, Regel in zwei Zeilen
    view.classList.add('kwahl');
    const waehle = (f) => {
      const ev = killerChooseField(st, f);
      if (ev.type === 'taken') { toast(L('Feld vergeben', 'Target already taken')); return; }
      buzz(HAPTIC.tap);
      store.save();
      renderKillerGame(document.getElementById('view'));
    };
    const frei = KILLER_FIELDS.filter(f => !st.felder.includes(f));
    view.append(
      el('div', { class: 'kw-head' },
        el('span', { class: 'kw-kicker' }, L('Feld-Wahl ' + (st.wahlIdx + 1) + ' von ' + st.players.length, 'Pick ' + (st.wahlIdx + 1) + ' of ' + st.players.length)),
        el('b', { class: 'kw-name' }, st.players[st.wahlIdx].name),
        el('span', { class: 'kw-sub' }, L('wählt ein Feld. Helle Felder sind frei.', 'picks a target. Bright numbers are free.'))),
      el('div', { class: 'kw-chips' }, ...st.players.map((pl, i) => el('span', { class: 'kw-chip' + (i === st.wahlIdx ? ' on' : '') + (st.felder[i] != null ? ' fix' : '') },
        el('span', { class: 'kw-chip-name' }, pl.name),
        el('b', { class: 'num' }, st.felder[i] != null ? feldLabel(st.felder[i]) : (i === st.wahlIdx ? L('wählt', 'picking') : L('offen', 'open')))))));
    const wb = el('div', { class: 'boardwrap kw-board' });
    wb.append(buildBoard({
      onThrow: (seg) => { const f = (seg.kind === 'bull' || seg.kind === 'outer') ? 25 : seg.number; if (KILLER_FIELDS.includes(f)) waehle(f); },
      highlight: frei.flatMap(f => f === 25 ? ['25', '50'] : ['' + f, 'D' + f, 'T' + f])
    }));
    view.append(wb, el('p', { class: 'kw-regel' },
      L('Triff dein Feld dreimal, dann bist du Killer. Als Killer nimmst du den anderen auf ihrem Feld die Leben.',
        'Hit your number three times to become a Killer. As a Killer you take lives on the other players\' numbers.')));
    const wahl = el('div', { class: 'padgrid7 wahl' });
    for (const f of KILLER_FIELDS) {
      const vergeben = st.felder.includes(f);
      wahl.append(el('button', {
        class: 'padkey num' + (f === 25 ? ' bullkey txt' : '') + (vergeben ? ' dead' : ''),
        style: vergeben ? 'opacity:.3' : '',
        disabled: vergeben ? '' : null,
        onclick: () => waehle(f)
      }, feldLabel(f)));
    }
    view.append(wahl);
    return;
  }

  const zeilen = st.players.map((pl, i) => el('tr', { class: 'ck-row' + (st.lives[i] <= 0 ? ' dead' : '') },
    el('td', { class: 'ck-num' + (i === st.current && !st.finished ? ' on' : '') }, pl.name),
    el('td', { class: 'ck-pts num' }, feldLabel(st.felder[i])),
    el('td', { class: 'ck-pts ck-lives', 'aria-label': st.lives[i] + L(' Leben', ' lives') }, ...Array.from({ length: Math.max(3, st.lives[i]) }, (_, k) => el('i', { class: 'life' + (k < st.lives[i] ? ' on' : '') }))),
    el('td', { class: 'ck-pts num ck-kstat' + (st.marks[i] >= 3 ? ' is-killer' : '') }, st.marks[i] >= 3 ? 'Killer' : st.marks[i] + '/3')));
  view.append(el('div', { class: 'ck-table' + (st.players.length >= 4 ? ' crowd' : '') },
    el('table', { class: 'ck-tbl' },
      el('thead', {}, el('tr', { class: 'ck-head' }, el('th', { class: 'ck-name' }, L('Spieler', 'Player')), el('th', { class: 'ck-name' }, L('Feld', 'Target')), el('th', { class: 'ck-name' }, L('Leben', 'Lives')), el('th', { class: 'ck-name' }, 'Killer'))),
      el('tbody', {}, ...zeilen))));

  const visitbar = el('div', { class: 'visitbar', id: 'visitbar' });
  for (let i = 0; i < 3; i++) visitbar.append(el('span', { class: 'pc-t' + (i < st.dartsInTurn ? ' on' : '') }, i < st.dartsInTurn ? '•' : ''));
  view.append(visitbar);

  const killer = st.marks[st.current] >= 3;
  view.append(el('div', { class: 'statusline', id: 'statusline' },
    el('span', {}, st.finished ? L('Sieger: ', 'Winner: ') : L('am Zug: ', 'Up: '), el('b', {}, st.players[st.finished ? st.winner : st.current].name)),
    el('span', { class: 'sl-co' }, st.finished ? 'GAME SHOT' : (killer ? 'Killer' : st.marks[st.current] + L('/3 zum Killer', '/3 to Killer')))));

  const pad = el('div', { class: 'pad', id: 'pad' });
  pad.dataset.rows = '4'; // 3 Zahlenreihen + Aktionsreihe
  const grid = el('div', { class: 'padgrid7' });
  const keys = [...Array.from({ length: 20 }, (_, k) => k + 1), 25];
  for (const n of keys) {
    grid.append(el('button', {
      class: 'padkey num' + (n === 25 ? ' bullkey' : ''),
      onclick: () => { buzz(HAPTIC.tap); fireKiller(session, makeThrow('single', n)); }
    }, n === 25 ? '25' : String(n)));
  }
  const missBtn = el('button', { class: 'padkey act miss num', onclick: () => { buzz(HAPTIC.tap); fireKiller(session, makeThrow('miss', 0)); } }, '0');
  const backBtn = el('button', { class: 'padkey act back', 'aria-label': L('Letzten Dart zurücknehmen', 'Undo last dart'), onclick: () => {
    const prev = popSnapshot(session.snapshots);
    if (!prev) { toast(L('Nichts zum Rückgängigmachen', 'Nothing to undo')); return; }
    session.state = prev;
    store.save();
    rerender();
  } }, icon('i-backspace'), el('span', { class: 'back-l' }, L('Zurück', 'Undo')));
  pad.append(grid, el('div', { class: 'padact' }, missBtn, backBtn));
  if (!st.finished) {
    const cur = st.current, f = st.felder[cur];
    view.append(gFocus({
      kicker: L('Feld von ', 'Target of ') + st.players[cur].name,
      big: feldLabel(f),
      sub: killer ? L('Killer! Triff die Felder der anderen.', 'Killer! Hit the others\' targets.') : L('Noch ', 'Hit ') + (3 - st.marks[cur]) + L('x treffen, dann bist du Killer.', 'x more to become Killer.'),
      darts: st.dartsInTurn
    }));
  }
  view.append(pad);
  requestAnimationFrame(fitGameScreen);
}

function fireKiller(session, t) {
  pushSnapshot(session.snapshots, session.state);
  flushPending();
  const st = session.state;
  const ev = applyKillerDart(st, t);
  if (ev.msg) toast(ev.msg, 1600);
  if (ev.type === 'match') {
    buzz(HAPTIC.gameShot);
    callGameShot(0);
    flashBig('GAME SHOT', 'gameshot');
    finishSession(session, false, ev);
    return;
  }
  store.save();
  renderKillerGame(document.getElementById('view'));
}

function renderHalveGame(view) {
  const session = store.state.session;
  const st = session.state;
  view.innerHTML = '';
  view.className = 'view view-game';

  const ziel = HALVE_TARGETS[Math.min(st.round, HALVE_TARGETS.length - 1)];
  const zielLabel = ziel === 25 ? 'BULL' : String(ziel);

  const top = el('div', { class: 'gtop' },
    el('button', { class: 'gbtn icon', title: L('Beenden', 'End match'), onclick: () => endEarly(() => {
      store.state.session = null; window.__DARTPRO_SESSION_ACTIVE = false; store.save(); rerender();
    }) }, icon('i-x')),
    el('span', { class: 'glabel' }, 'HALVE-IT · ' + L('RUNDE ', 'ROUND ') + Math.min(st.round + 1, 7) + '/7 · ' + L('ZIEL ', 'TARGET ') + zielLabel),
    el('span', { class: 'spacer' })
  );

  const kopf = el('tr', { class: 'ck-head' },
    el('th', { class: 'ck-name' }, L('Spieler', 'Player')),
    el('th', { class: 'ck-name' }, L('Punkte', 'Points')),
    el('th', { class: 'ck-name' }, L('Treffer', 'Hits')));
  const zeilen = st.players.map((pl, i) => el('tr', { class: 'ck-row' },
    el('td', { class: 'ck-num' + (i === st.current && !st.finished ? ' on' : '') }, pl.name),
    el('td', { class: 'ck-pts num' + (i === st.current && !st.finished ? ' on' : '') }, String(st.points[i])),
    el('td', { class: 'ck-pts num' }, String(st.hits[i]))));
  const tabelle = el('div', { class: 'ck-table' + (st.players.length >= 4 ? ' crowd' : '') },
    el('table', { class: 'ck-tbl' },
      el('thead', {}, kopf),
      el('tbody', {}, ...zeilen)));

  const visitbar = el('div', { class: 'visitbar', id: 'visitbar' });
  for (let i = 0; i < 3; i++) visitbar.append(el('span', { class: 'pc-t' + (i < st.dartsInTurn ? ' on' : '') }, i < st.dartsInTurn ? '•' : ''));

  const statusline = el('div', { class: 'statusline', id: 'statusline' },
    el('span', {}, st.finished ? L('Sieger: ', 'Winner: ') : L('am Zug: ', 'Up: '), el('b', {}, st.players[st.finished ? st.winner : st.current].name)),
    el('span', { class: 'sl-co num' }, st.finished ? 'GAME SHOT' : L('Ziel ', 'Target ') + zielLabel));

  const pad = el('div', { class: 'pad', id: 'pad' });
  session.padMode = session.padMode || 'single';
  pad.dataset.rows = '4'; // 3 Zahlenreihen + Aktionsreihe
  pad.dataset.mode = session.padMode;
  const setMode = (m) => {
    session.padMode = m;
    pad.dataset.mode = m;
    dBtn.classList.toggle('on', m === 'double');
    tBtn.classList.toggle('on', m === 'triple');
  };
  const grid = el('div', { class: 'padgrid7' });
  const keys = [...Array.from({ length: 20 }, (_, k) => k + 1), 25];
  for (const n of keys) {
    grid.append(el('button', {
      class: 'padkey num' + (n === 25 ? ' bullkey' : ''),
      onclick: () => {
        buzz(HAPTIC.tap);
        const m = session.padMode;
        if (m !== 'single') setMode('single');
        const thr = n === 25 ? makeThrow(m === 'double' ? 'bull' : 'single', 25) : makeThrow(m, n);
        fireHalve(session, thr);
      }
    }, n === 25 ? '25' : String(n)));
  }
  const missBtn = el('button', { class: 'padkey act miss num', onclick: () => { buzz(HAPTIC.tap); setMode('single'); fireHalve(session, makeThrow('miss', 0)); } }, '0');
  const dBtn = el('button', { class: 'padkey act dbl' + (session.padMode === 'double' ? ' on' : ''), onclick: () => { buzz(HAPTIC.tap); setMode(session.padMode === 'double' ? 'single' : 'double'); } }, 'DOUBLE');
  const tBtn = el('button', { class: 'padkey act trp' + (session.padMode === 'triple' ? ' on' : ''), onclick: () => { buzz(HAPTIC.tap); setMode(session.padMode === 'triple' ? 'single' : 'triple'); } }, 'TRIPLE');
  const backBtn = el('button', { class: 'padkey act back', 'aria-label': L('Letzten Dart zurücknehmen', 'Undo last dart'), onclick: () => {
    const prev = popSnapshot(session.snapshots);
    if (!prev) { toast(L('Nichts zum Rückgängigmachen', 'Nothing to undo')); return; }
    session.state = prev;
    store.save();
    rerender();
  } }, icon('i-backspace'), el('span', { class: 'back-l' }, L('Zurück', 'Undo')));
  pad.append(grid, el('div', { class: 'padact' }, missBtn, dBtn, tBtn, backBtn));

  const focus = st.finished ? null : gFocus({
    kicker: L('Runde ', 'Round ') + Math.min(st.round + 1, 7) + L(' von 7 · Ziel', ' of 7 · target'),
    big: zielLabel,
    sub: st.players[st.current].name + L(' ist dran · ohne Treffer halbiert', ' is up · no hit halves'),
    darts: st.dartsInTurn,
    dots: HALVE_TARGETS.map((_, r) => r < st.round ? 'done' : r === st.round ? 'cur' : '')
  });
  view.append(top, tabelle, visitbar, statusline, ...(focus ? [focus] : []), pad);
  requestAnimationFrame(fitGameScreen);
}

function fireHalve(session, t) {
  pushSnapshot(session.snapshots, session.state);
  flushPending();
  const st = session.state;
  const ev = applyHalveDart(st, t);
  if (ev.halved) { buzz(HAPTIC.bust || HAPTIC.tap); flashBig(L('HALBIERT', 'HALVED'), 'bust'); }
  if (ev.type === 'match') {
    buzz(HAPTIC.gameShot);
    callGameShot(0);
    flashBig('GAME SHOT', 'gameshot');
    finishSession(session, false, ev);
    return;
  }
  store.save();
  renderHalveGame(document.getElementById('view'));
}

function renderCricketGame(view) {
  const session = store.state.session;
  const st = session.state;
  view.innerHTML = '';
  view.className = 'view view-game';

  const top = el('div', { class: 'gtop' },
    el('button', { class: 'gbtn icon', title: L('Beenden', 'End match'), onclick: () => endEarly(() => {
      store.state.session = null; window.__DARTPRO_SESSION_ACTIVE = false; store.save(); rerender();
    }) }, icon('i-x')),
    el('span', { class: 'glabel' }, st.mode === 'cutthroat' ? 'CRICKET · CUT-THROAT' : 'CRICKET · STANDARD'),
    el('span', { class: 'spacer' })
  );

  const visitbar = el('div', { class: 'visitbar', id: 'visitbar' });
  const vc = session.visitCount || 0;
  for (let i = 0; i < 3; i++) visitbar.append(el('span', { class: 'pc-t' + (i < vc ? ' on' : '') }, i < vc ? '•' : ''));

  const statusline = el('div', { class: 'statusline', id: 'statusline' });
  statusline.append(
    el('span', {}, L('am Zug: ', 'Up: '), el('b', {}, st.players[st.current].name)),
    el('span', { class: 'sl-co num' }, st.points[st.current] + L(' Pkt', ' pts'))
  );

  const pad = el('div', { class: 'pad', id: 'pad' });
  session.padMode = 'single';
  pad.dataset.rows = '2';
  pad.dataset.mode = 'single';
  const setMode = (m) => {
    session.padMode = m;
    pad.dataset.mode = m;
    dBtn.classList.toggle('on', m === 'double');
    tBtn.classList.toggle('on', m === 'triple');
  };
  const grid = el('div', { class: 'padgrid7' });
  for (const n of [20, 19, 18, 17, 16, 15]) {
    grid.append(el('button', {
      class: 'padkey num',
      onclick: () => {
        buzz(HAPTIC.tap);
        const m = session.padMode;
        if (m !== 'single') setMode('single');
        fireCricket(session, makeThrow(m, n), view);
      }
    }, String(n)));
  }
  grid.append(el('button', {
    class: 'padkey bullkey',
    onclick: () => {
      const m = session.padMode;
      if (m === 'triple') { buzz(HAPTIC.tap); toast(L('Triple Bull gibt es nicht', 'There is no Triple Bull')); return; }
      buzz(HAPTIC.tap);
      if (m !== 'single') setMode('single');
      fireCricket(session, makeThrow('bull', 50), view);
    }
  }, 'BULL'));
  const missBtn = el('button', { class: 'padkey act miss num', onclick: () => { buzz(HAPTIC.tap); setMode('single'); fireCricket(session, makeThrow('miss', 0), view); } }, '0');
  const dBtn = el('button', { class: 'padkey act dbl', onclick: () => { buzz(HAPTIC.tap); setMode(session.padMode === 'double' ? 'single' : 'double'); } }, 'DOUBLE');
  const tBtn = el('button', { class: 'padkey act trp', onclick: () => { buzz(HAPTIC.tap); setMode(session.padMode === 'triple' ? 'single' : 'triple'); } }, 'TRIPLE');
  const backBtn = el('button', { class: 'padkey act back', 'aria-label': L('Letzten Dart zurücknehmen', 'Undo last dart'), onclick: () => {
    const prev = popSnapshot(session.snapshots);
    if (!prev) { toast(L('Nichts zum Rückgängigmachen', 'Nothing to undo')); return; }
    session.state = prev;
    store.save();
    rerender();
  } }, icon('i-backspace'), el('span', { class: 'back-l' }, L('Zurück', 'Undo')));
  const actions = el('div', { class: 'padact' }, missBtn, dBtn, tBtn, backBtn);
  pad.append(grid, actions);

  const focus = st.finished ? null : gFocus({
    kicker: L('Am Zug', 'Up'),
    big: st.players[st.current].name,
    sub: st.points[st.current] + L(' Punkte · 15 bis 20 und Bull schließen', ' points · close 15 to 20 and bull'),
    darts: vc
  });
  view.append(top, cricketMarksTable(st), visitbar, statusline, ...(focus ? [focus] : []), pad);
  requestAnimationFrame(fitGameScreen);
}

function fireCricket(session, t, view) {
  pushSnapshot(session.snapshots, session.state);
  flushPending();
  const st = session.state;
  const ev = applyCricketDart(st, t);
  if (ev.type === 'match') {
    buzz(HAPTIC.gameShot);
    callGameShot(0);
    flashBig('GAME SHOT', 'gameshot');
    finishSession(session, false, ev);
    return;
  }
  session.visitCount = (session.visitCount || 0) + 1;
  if (session.visitCount >= 3) { cricketNextTurn(st); session.visitCount = 0; }
  store.save();
  renderCricketGame(document.getElementById('view'));
}
