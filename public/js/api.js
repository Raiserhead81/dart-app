// API-Client: Bearer-Token (localStorage), alle Endpunkte same-origin unter /api/.

const TOKEN_KEY = 'dartpro.token';

export function getToken() {
  try { return localStorage.getItem(TOKEN_KEY); } catch (e) { return null; }
}
export function setToken(t) {
  try {
    if (t) localStorage.setItem(TOKEN_KEY, t);
    else localStorage.removeItem(TOKEN_KEY);
  } catch (e) { /* egal */ }
}
export function getAuth() {
  const s = window.__DARTPRO?.state?.auth;
  if (s?.token) return s;
  const t = getToken();
  return t ? { token: t } : null;
}

async function req(path, opts = {}) {
  const token = getToken();
  // KAY 17.12.: nie haengen bei schlechtem Netz (Offline-App) -> nach 8 s abbrechen
  const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const tmr = ctl ? setTimeout(() => ctl.abort(), opts.timeout || 8000) : null;
  const res = await fetch('/api' + path, {
    signal: ctl ? ctl.signal : undefined,
    method: opts.method || 'GET',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: 'Bearer ' + token } : {})
    },
    body: opts.body ? JSON.stringify(opts.body) : undefined
  }).finally(() => { if (tmr) clearTimeout(tmr); });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `HTTP ${res.status}`);
  }
  return data;
}

export const api = {
  register: (name, password, email) => req('/auth/register', { method: 'POST', body: { name, password, email } }),
  forgot: (name) => req('/auth/forgot', { method: 'POST', body: { name } }),
  reset: (name, code, password) => req('/auth/reset', { method: 'POST', body: { name, code, password } }),
  setEmail: (email) => req('/auth/email', { method: 'PUT', body: { email } }),
  login: (name, password) => req('/auth/login', { method: 'POST', body: { name, password } }),
  me: () => req('/auth/me'),
  friends: () => req('/friends'),
  addFriend: (code) => req('/friends', { method: 'POST', body: { code } }),
  removeFriend: (userId) => req('/friends/' + userId, { method: 'DELETE' }),
  ranking: () => req('/ranking'),
  compareFriends: (me) => req('/friends/compare' + (me ? '?me=' + encodeURIComponent(me) : '')),
  syncDelete: (ids) => req('/sync/games/delete', { method: 'POST', body: { ids } }),
  createMatch: (friendId, config) => req('/matches', { method: 'POST', body: { friendId, config } }),
  matches: () => req('/matches'),
  getMatch: (id) => req('/matches/' + id),
  throwDart: (id, dart) => req(`/matches/${id}/throws`, { method: 'POST', body: { dart } }),
  syncPush: (games) => req('/sync/games', { method: 'POST', body: { games } }),
  syncPull: (since) => req('/sync/games?since=' + encodeURIComponent(since || '')),
  syncRestoreAck: (id) => req('/sync/restore-ack', { method: 'POST', body: { id } })
};
