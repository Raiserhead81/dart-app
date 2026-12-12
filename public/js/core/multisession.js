// GENERATED aus src/ — nicht hier editieren. Quelle: ../src/ (npm run sync)
// Mehrere parallele lokale Spiele. Genau EIN Spiel ist aktiv (state.session) —
// alle Stellen im Code lesen nur dieses. Die uebrigen stehen in state.parkedSessions
// und lassen sich jederzeit fortsetzen. Reine Funktionen (Tests ohne Browser).

const MODE_LABEL = { x01: 'X01', cricket: 'Cricket', halveit: 'Halve-It', killer: 'Killer' };
const MAX_PARKED = 8;

function makeKey() {
  return 'park' + Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
}

function keyOf(s, uid) {
  if (!s.key) s.key = typeof uid === 'function' ? uid() : makeKey();
  return s.key;
}

// Kurzinfo eines Spiels fuer die Liste (Spieler, Modus, Spielstand).
export function sessionMeta(s, uid) {
  const st = (s && s.state) || {};
  const players = (st.players || []).map(p => (p && typeof p === 'object' ? p.name : p)).filter(Boolean);
  const legs = Array.isArray(st.legsWon) ? st.legsWon : null;
  const type = s ? s.type : null;
  return {
    key: s ? keyOf(s, uid) : null,
    type,
    typeLabel: type === 'x01' ? String(st.start || 501) + (st.doubleOut ? ' DO' : '') : (MODE_LABEL[type] || String(type || '')),
    players,
    score: legs && legs.length > 1 ? legs.join(' : ') : '',
    date: s && s.date ? s.date : null,
    finished: !!st.finished
  };
}

// Alle offenen (nicht beendeten) Spiele: das aktive zuerst, dann die geparkten.
export function openGames(state, uid) {
  const out = [];
  if (state.session && !(state.session.state && state.session.state.finished)) {
    out.push({ ...sessionMeta(state.session, uid), active: true });
  }
  for (const s of state.parkedSessions || []) {
    if (s && !(s.state && s.state.finished)) out.push({ ...sessionMeta(s, uid), active: false });
  }
  return out;
}

// Aktives Spiel abstellen, damit ein neues starten kann.
// Beendete Spiele werden nicht geparkt (die rueckt das Spiel selbst ab).
export function parkActiveSession(state, uid) {
  const s = state.session;
  if (!s || (s.state && s.state.finished)) return false;
  if (!Array.isArray(state.parkedSessions)) state.parkedSessions = [];
  const key = keyOf(s, uid);
  state.parkedSessions = state.parkedSessions.filter(p => p && p.key !== key);
  state.parkedSessions.push(s);
  if (state.parkedSessions.length > MAX_PARKED) state.parkedSessions = state.parkedSessions.slice(-MAX_PARKED);
  state.session = null;
  return true;
}

// Geparktes Spiel fortsetzen. Das bisher aktive (falls offen) parkt dafuer.
export function resumeParkedSession(state, key, uid) {
  const list = Array.isArray(state.parkedSessions) ? state.parkedSessions : [];
  const idx = list.findIndex(p => p && p.key === key);
  if (idx < 0) return false;
  const chosen = list.splice(idx, 1)[0];
  if (state.session && !(state.session.state && state.session.state.finished)) {
    keyOf(state.session, uid);
    list.push(state.session);
  }
  state.parkedSessions = list;
  state.session = chosen;
  return true;
}

export function discardParkedSession(state, key) {
  const list = state.parkedSessions || [];
  const before = list.length;
  state.parkedSessions = list.filter(p => p && p.key !== key);
  return state.parkedSessions.length !== before;
}
