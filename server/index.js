// DartPro API: Auth (bcrypt+Token), Freundesnetzwerk, Online-Matches (Polling), Cloud-Sync.
// Multi-Tenant-Regel: Jede Abfrage ist per user_id gescoped. Kein SSO in v1.

import express from 'express';
import { openDb } from './db.js';
import { hashPassword, checkPassword, newToken, newFriendCode } from './auth.js';
import { sendMail, resetMailHtml, maskMail } from './mail.js';
import { createHash, randomInt } from 'node:crypto';
import { newX01, applyDart } from '../src/x01.js';
import { buildX01GameRecord } from '../src/result.js';
import { makeThrow } from '../src/segments.js';
import { accountAliases, isGenericName, computeMultiStats, compactStats, computeHeadToHead } from '../src/compare.js';

const PORT = process.env.PORT || 3121;
const db = openDb();
const app = express();
app.use(express.json({ limit: '2mb' }));

// ---------- Rate-Limit (einfach, in-memory) ----------
const buckets = new Map();
const RL_MULT = Number(process.env.DART_RATELIMIT_MULT || 1); // Tests: viele Logins von einer IP
function rateLimit(limit, windowMs, keyFn = req => req.ip) {
  limit = limit * RL_MULT;
  return (req, res, next) => {
    const key = keyFn(req);
    const now = Date.now();
    const b = buckets.get(key) || { count: 0, reset: now + windowMs };
    if (now > b.reset) { b.count = 0; b.reset = now + windowMs; }
    b.count++;
    buckets.set(key, b);
    if (b.count > limit) return res.status(429).json({ error: 'Zu viele Anfragen – kurz warten' });
    next();
  };
}
// alte Buckets gelegentlich vergessen
setInterval(() => {
  const now = Date.now();
  for (const [k, b] of buckets) if (now > b.reset) buckets.delete(k);
}, 120000).unref();

const authLimit = rateLimit(12, 60000);
const apiLimit = rateLimit(240, 60000);

// ---------- Auth-Middleware ----------
function auth(req, res, next) {
  const h = req.headers.authorization || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Nicht eingeloggt' });
  const row = db.prepare(`
    SELECT s.token, s.expires_at, u.id, u.name, u.friend_code
    FROM sessions s JOIN users u ON u.id = s.user_id
    WHERE s.token = ?
  `).get(token);
  if (!row || row.expires_at < new Date().toISOString()) return res.status(401).json({ error: 'Session abgelaufen' });
  req.user = { id: row.id, name: row.name, friendCode: row.friend_code };
  next();
}

const pub = u => ({ userId: u.id, name: u.name, friendCode: u.friend_code, email: u.email ? maskMail(u.email) : null, hasEmail: !!u.email });
const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,190}\.[a-z]{2,}$/i;
const normMail = m => String(m || '').trim().toLowerCase();
const newSession = (userId) => {
  const token = newToken();
  db.prepare('INSERT INTO sessions (token, user_id, created_at, expires_at) VALUES (?,?,?,?)')
    .run(token, userId, new Date().toISOString(), new Date(Date.now() + 180 * 864e5).toISOString());
  return token;
};

// ---------- Health ----------
app.get('/api/health', (req, res) => {
  res.json({ ok: true, service: 'dartpro-api', time: new Date().toISOString() });
});

// ---------- Live-Diagnose (Kamera-Test ohne Kabel; kein Auth, max 1 Insert/s) ----------
let diagLastInsert = 0;
app.post('/api/diag', (req, res) => {
  const now = Date.now();
  if (now - diagLastInsert < 1000) return res.status(429).json({ error: 'max 1 Speicherung pro Sekunde' });
  const b = req.body || {};
  const num = v => (v == null || v === '' || isNaN(Number(v))) ? null : Number(v);
  const info = db.prepare(`
    INSERT INTO diag (ts, hell, q, r, cx, cy, rx, ry, rot, cal, info, img, created_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)
  `).run(
    num(b.ts) ?? now, num(b.hell), num(b.q), num(b.r), num(b.cx), num(b.cy),
    num(b.rx), num(b.ry), num(b.rot),
    b.cal == null ? null : JSON.stringify(b.cal).slice(0, 300),
    String(b.info || '').slice(0, 500),
    b.img == null ? null : String(b.img).slice(0, 100000),
    new Date().toISOString()
  );
  diagLastInsert = now;
  // Historie begrenzen: nur die letzten 200 Eintraege behalten
  db.prepare('DELETE FROM diag WHERE id NOT IN (SELECT id FROM diag ORDER BY id DESC LIMIT 200)').run();
  res.json({ ok: true, id: Number(info.lastInsertRowid) });
});

app.get('/api/diag/latest', (req, res) => {
  const row = db.prepare('SELECT * FROM diag ORDER BY id DESC LIMIT 1').get();
  if (!row) return res.json(null);
  try { row.cal = row.cal ? JSON.parse(row.cal) : null; } catch (_) { row.cal = null; }
  res.json(row);
});

// Letztes Diagnose-Bild als echtes JPEG (Kamerabild remote ansehen)
app.get('/api/diag/img', (req, res) => {
  const row = db.prepare('SELECT img FROM diag WHERE img IS NOT NULL ORDER BY id DESC LIMIT 1').get();
  if (!row || !row.img) return res.status(404).json({ error: 'kein diag-bild vorhanden' });
  try {
    const buf = Buffer.from(row.img, 'base64');
    res.set('Content-Type', 'image/jpeg');
    res.set('Cache-Control', 'no-store');
    res.send(buf);
  } catch (e) { res.status(404).json({ error: 'img nicht dekodierbar' }); }
});

// ---------- Auth ----------
app.post('/api/auth/register', authLimit, (req, res) => {
  const name = String(req.body?.name || '').trim();
  const password = String(req.body?.password || '');
  if (!/^[a-zA-Z0-9 _.\-]{2,24}$/.test(name)) return res.status(400).json({ error: 'Name: 2-24 Zeichen (Buchstaben, Zahlen, _ - .)' });
  if (password.length < 8) return res.status(400).json({ error: 'Passwort: mindestens 8 Zeichen' });
  const email = normMail(req.body?.email);
  if (!EMAIL_RE.test(email)) return res.status(400).json({ error: 'Bitte eine gültige E-Mail angeben (für „Passwort vergessen“)' });
  if (db.prepare('SELECT 1 FROM users WHERE lower(name) = lower(?)').get(name)) return res.status(409).json({ error: 'Name vergeben' });
  if (db.prepare('SELECT 1 FROM users WHERE email = ?').get(email)) return res.status(409).json({ error: 'E-Mail wird schon verwendet' });
  const code = newFriendCode(db);
  const info = db.prepare('INSERT INTO users (name, pass_hash, friend_code, created_at, email) VALUES (?,?,?,?,?)')
    .run(name, hashPassword(password), code, new Date().toISOString(), email);
  const token = newToken();
  db.prepare('INSERT INTO sessions (token, user_id, created_at, expires_at) VALUES (?,?,?,?)')
    .run(token, info.lastInsertRowid, new Date().toISOString(), new Date(Date.now() + 180 * 864e5).toISOString());
  res.json({ token, userId: info.lastInsertRowid, name, friendCode: code });
});

app.post('/api/auth/login', authLimit, (req, res) => {
  const name = String(req.body?.name || '').trim();
  const u = db.prepare('SELECT * FROM users WHERE name = ?').get(name);
  if (!u || !checkPassword(req.body?.password, u.pass_hash)) return res.status(401).json({ error: 'Name oder Passwort falsch' });
  const token = newToken();
  db.prepare('INSERT INTO sessions (token, user_id, created_at, expires_at) VALUES (?,?,?,?)')
    .run(token, u.id, new Date().toISOString(), new Date(Date.now() + 180 * 864e5).toISOString());
  res.json({ token, userId: u.id, name: u.name, friendCode: u.friend_code, hasEmail: !!u.email });
});

app.get('/api/auth/me', auth, (req, res) => {
  const u = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  res.json(pub(u));
});

// ---------- Passwort vergessen (KAY 05.12.) ----------
// Code per Mail an die Konto-Adresse; Konten ohne Mail -> Admin (DART_ADMIN_MAIL).
// Antwort immer gleich (keine Konto-Aufzaehlung). Code: 6 Ziffern, 15 Min, max 5 Versuche.
const forgotLimit = rateLimit(5, 15 * 60000, req => 'forgot:' + req.ip);
const codeHash = (uid, code) => createHash('sha256').update(uid + ':' + code).digest('hex');
app.post('/api/auth/forgot', forgotLimit, (req, res) => {
  const ident = String(req.body?.name || '').trim();
  const generic = { ok: true, message: 'Wenn das Konto existiert, ist ein Code per E-Mail unterwegs.' };
  if (!ident) return res.status(400).json({ error: 'Name oder E-Mail angeben' });
  const u = db.prepare('SELECT * FROM users WHERE lower(name) = lower(?) OR email = ?').get(ident, normMail(ident));
  if (!u) return res.json(generic);
  const to = u.email || process.env.DART_ADMIN_MAIL;
  if (!to) return res.json(generic);
  const code = String(randomInt(0, 1e6)).padStart(6, '0');
  db.prepare('UPDATE password_resets SET used = 1 WHERE user_id = ? AND used = 0').run(u.id);
  db.prepare('INSERT INTO password_resets (user_id, code_hash, expires_at, created_at) VALUES (?,?,?,?)')
    .run(u.id, codeHash(u.id, code), new Date(Date.now() + 15 * 60000).toISOString(), new Date().toISOString());
  const r = sendMail(to, 'DartPro: Dein Code für ein neues Passwort', resetMailHtml(u.name, code, { viaAdmin: !u.email }));
  if (!r.ok) console.error('forgot-mail fehlgeschlagen', u.id, r.error);
  res.json(generic);
});

app.post('/api/auth/reset', authLimit, (req, res) => {
  const ident = String(req.body?.name || '').trim();
  const code = String(req.body?.code || '').replace(/\D/g, '');
  const password = String(req.body?.password || '');
  if (password.length < 8) return res.status(400).json({ error: 'Passwort: mindestens 8 Zeichen' });
  const u = db.prepare('SELECT * FROM users WHERE lower(name) = lower(?) OR email = ?').get(ident, normMail(ident));
  const bad = () => res.status(400).json({ error: 'Code falsch oder abgelaufen' });
  if (!u || code.length !== 6) return bad();
  const r = db.prepare('SELECT * FROM password_resets WHERE user_id = ? AND used = 0 ORDER BY id DESC LIMIT 1').get(u.id);
  if (!r || r.expires_at < new Date().toISOString() || r.attempts >= 5) return bad();
  if (r.code_hash !== codeHash(u.id, code)) {
    db.prepare('UPDATE password_resets SET attempts = attempts + 1 WHERE id = ?').run(r.id);
    return bad();
  }
  db.prepare('UPDATE password_resets SET used = 1 WHERE id = ?').run(r.id);
  db.prepare('UPDATE users SET pass_hash = ? WHERE id = ?').run(hashPassword(password), u.id);
  db.prepare('DELETE FROM sessions WHERE user_id = ?').run(u.id); // ueberall abmelden (Standard nach Reset)
  const token = newSession(u.id);
  res.json({ token, userId: u.id, name: u.name, friendCode: u.friend_code, hasEmail: !!u.email });
});

app.put('/api/auth/email', auth, (req, res) => {
  const email = normMail(req.body?.email);
  if (!EMAIL_RE.test(email)) return res.status(400).json({ error: 'Ungültige E-Mail' });
  const other = db.prepare('SELECT id FROM users WHERE email = ? AND id <> ?').get(email, req.user.id);
  if (other) return res.status(409).json({ error: 'E-Mail wird schon verwendet' });
  db.prepare('UPDATE users SET email = ? WHERE id = ?').run(email, req.user.id);
  res.json({ ok: true, email: maskMail(email) });
});

// ---------- Freunde ----------
app.get('/api/friends', auth, (req, res) => {
  const rows = db.prepare(`
    SELECT u.id, u.name FROM friendships f JOIN users u ON u.id = f.friend_id
    WHERE f.user_id = ? ORDER BY u.name
  `).all(req.user.id);
  res.json(rows.map(r => ({ userId: r.id, name: r.name })));
});

app.post('/api/friends', auth, apiLimit, (req, res) => {
  const code = String(req.body?.code || '').trim();
  if (!/^\d{6}$/.test(code)) return res.status(400).json({ error: 'Freundescode: 6 Ziffern' });
  const target = db.prepare('SELECT id FROM users WHERE friend_code = ?').get(code);
  if (!target) return res.status(404).json({ error: 'Kein Konto mit diesem Code' });
  if (target.id === req.user.id) return res.status(400).json({ error: 'Das bist du selbst' });
  const dup = db.prepare('SELECT 1 FROM friendships WHERE user_id = ? AND friend_id = ?').get(req.user.id, target.id);
  if (dup) return res.status(409).json({ error: 'Schon in deiner Liste' });
  db.prepare('INSERT INTO friendships (user_id, friend_id, created_at) VALUES (?,?,?)').run(req.user.id, target.id, new Date().toISOString());
  // gegenläufig automatisch mit (beidseitige Freundschaft)
  db.prepare('INSERT OR IGNORE INTO friendships (user_id, friend_id, created_at) VALUES (?,?,?)').run(target.id, req.user.id, new Date().toISOString());
  res.json({ ok: true, friend: { userId: target.id } });
});

app.delete('/api/friends/:userId', auth, (req, res) => {
  db.prepare('DELETE FROM friendships WHERE (user_id=? AND friend_id=?) OR (user_id=? AND friend_id=?)')
    .run(req.user.id, req.params.userId, req.params.userId, req.user.id);
  res.json({ ok: true });
});

// ---------- Rangliste & Direktvergleich (ich + Freunde) ----------
function loadUserBundle(userId, excludeNames, extraAliases = []) {
  const u = db.prepare('SELECT id, name FROM users WHERE id=?').get(userId);
  if (!u) return null;
  const games = db.prepare('SELECT game FROM synced_games WHERE owner_id=?').all(userId)
    .map(r => { try { return JSON.parse(r.game); } catch { return null; } })
    .filter(Boolean);
  const aliases = accountAliases(games, u.name, excludeNames);
  // Eigenes lokales Profil (z.B. "Kay"), das der Client mitschickt, zaehlt immer zum Konto.
  for (const n of extraAliases) {
    const k = String(n || '').trim();
    if (!k || k.length > 24 || isGenericName(k)) continue;
    const lk = k.toLowerCase();
    if (aliases.some(a => a.toLowerCase() === lk)) continue;
    if ((excludeNames || []).some(e => String(e || '').toLowerCase() === lk)) continue;
    aliases.push(k);
  }
  const stats = compactStats(computeMultiStats(games, aliases));
  return { user: u, games, aliases, stats };
}

app.get('/api/ranking', auth, (req, res) => {
  const ids = [req.user.id, ...db.prepare('SELECT friend_id id FROM friendships WHERE user_id=?').all(req.user.id).map(r => r.id)];
  const users = ids.map(id => db.prepare('SELECT id, name FROM users WHERE id=?').get(id)).filter(Boolean);
  const out = [];
  for (const u of users) {
    const others = users.filter(x => x.id !== u.id).map(x => x.name);
    const b = loadUserBundle(u.id, others);
    if (!b) continue;
    out.push({
      userId: u.id,
      name: u.name,
      avg3: b.stats.avg3,
      avg7d: b.stats.avg7d,
      first9: b.stats.first9,
      doublesPct: b.stats.doubles.pct,
      checkoutPct: b.stats.checkout.pct,
      max180: b.stats.counts.c180,
      c180: b.stats.counts.c180,
      bestVisit: b.stats.bestVisit,
      wins: b.stats.wins,
      games: b.stats.games,
      legs: b.stats.legsPlayed,
      legsWon: b.stats.legsWon
    });
  }
  out.sort((a, b) => (b.avg3 ?? -1) - (a.avg3 ?? -1));
  res.json(out);
});

app.get('/api/friends/compare', auth, apiLimit, (req, res) => {
  const friendIds = db.prepare('SELECT friend_id id FROM friendships WHERE user_id=?').all(req.user.id).map(r => r.id);
  const friendUsers = friendIds.map(id => db.prepare('SELECT id, name FROM users WHERE id=?').get(id)).filter(Boolean);
  const allNames = [req.user.name, ...friendUsers.map(u => u.name)];

  const me = loadUserBundle(req.user.id, friendUsers.map(u => u.name), [String(req.query.me || '')]);
  if (!me) return res.status(404).json({ error: 'Nutzer nicht gefunden' });

  const friends = [];
  for (const fu of friendUsers) {
    const others = allNames.filter(n => n.toLowerCase() !== fu.name.toLowerCase());
    const fb = loadUserBundle(fu.id, others);
    if (!fb) continue;
    const h2h = computeHeadToHead([...me.games, ...fb.games], me.aliases, fb.aliases, { includeRaw: false, maxMatches: 15 });
    friends.push({
      userId: fu.id,
      name: fu.name,
      aliases: fb.aliases,
      stats: fb.stats,
      h2h
    });
  }
  friends.sort((a, b) => (b.h2h.games - a.h2h.games) || ((b.stats.avg3 ?? -1) - (a.stats.avg3 ?? -1)));

  res.json({
    me: { userId: me.user.id, name: me.user.name, aliases: me.aliases, stats: me.stats },
    friends
  });
});

// ---------- Online-Matches ----------
function matchView(m, viewerId) {
  const state = JSON.parse(m.state);
  const isOwner = m.owner_id === viewerId;
  const oppId = isOwner ? m.guest_id : m.owner_id;
  const opp = db.prepare('SELECT name FROM users WHERE id=?').get(oppId);
  const legsWonOpp = isOwner ? state.legsWon[1] : state.legsWon[0];
  const legsWonMe = isOwner ? state.legsWon[0] : state.legsWon[1];
  return {
    matchId: m.id,
    status: m.status,
    opponentName: opp?.name || '?',
    start: state.start,
    firstTo: state.firstTo,
    myTurn: m.status === 'active' && state.current === (isOwner ? 0 : 1),
    myIndex: isOwner ? 0 : 1,
    legsWonMe, legsWonOpp,
    winnerId: m.winner_id,
    state,
    updatedAt: m.updated_at
  };
}

app.post('/api/matches', auth, apiLimit, (req, res) => {
  const friendId = Number(req.body?.friendId);
  const cfg = req.body?.config || {};
  const f = db.prepare('SELECT 1 FROM friendships WHERE user_id=? AND friend_id=?').get(req.user.id, friendId);
  if (!f) return res.status(403).json({ error: 'Nicht in deiner Freundesliste' });
  const start = [101, 170, 301, 501, 701, 1001].includes(cfg.start) ? cfg.start : 501;
  const state = newX01({
    start,
    players: [req.user.name, (db.prepare('SELECT name FROM users WHERE id=?').get(friendId) || {}).name || 'Gegner'],
    doubleOut: cfg.doubleOut !== false,
    doubleIn: cfg.doubleIn === true,
    firstTo: Math.min(7, Math.max(1, cfg.firstTo || 3))
  });
  const id = 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const now = new Date().toISOString();
  db.prepare('INSERT INTO matches (id, owner_id, guest_id, config, state, status, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?)')
    .run(id, req.user.id, friendId, JSON.stringify({ start, doubleOut: state.doubleOut, firstTo: state.firstTo }), JSON.stringify(state), 'active', now, now);
  const m = db.prepare('SELECT * FROM matches WHERE id=?').get(id);
  res.json(matchView(m, req.user.id));
});

app.get('/api/matches', auth, (req, res) => {
  const rows = db.prepare(`
    SELECT * FROM matches WHERE owner_id=? OR guest_id=? ORDER BY updated_at DESC LIMIT 50
  `).all(req.user.id, req.user.id);
  res.json(rows.map(m => matchView(m, req.user.id)));
});

app.get('/api/matches/:id', auth, (req, res) => {
  const m = db.prepare('SELECT * FROM matches WHERE id=?').get(req.params.id);
  if (!m || (m.owner_id !== req.user.id && m.guest_id !== req.user.id)) return res.status(404).json({ error: 'Match nicht gefunden' });
  res.json(matchView(m, req.user.id));
});

app.post('/api/matches/:id/throws', auth, apiLimit, (req, res) => {
  const m = db.prepare('SELECT * FROM matches WHERE id=?').get(req.params.id);
  if (!m || (m.owner_id !== req.user.id && m.guest_id !== req.user.id)) return res.status(404).json({ error: 'Match nicht gefunden' });
  if (m.status !== 'active') return res.status(409).json({ error: 'Match beendet' });
  const state = JSON.parse(m.state);
  const isOwner = m.owner_id === req.user.id;
  const myIdx = isOwner ? 0 : 1;
  if (state.current !== myIdx) return res.status(409).json({ error: 'Du bist nicht am Zug' });
  const d = req.body?.dart || {};
  const thr = d.k ? d : makeThrow('miss', 0);
  const ev = applyDart(state, thr);
  const now = new Date().toISOString();
  let winnerId = null;
  if (state.finished) {
    const winnerIdx = state.winner;
    winnerId = winnerIdx === 0 ? m.owner_id : m.guest_id;
    db.prepare('UPDATE matches SET state=?, status=?, winner_id=?, updated_at=? WHERE id=?')
      .run(JSON.stringify(state), 'finished', winnerId, now, m.id);
    // Game-Record fuer beide als synced game ablegen
    try {
      const rec = buildX01GameRecord(state, { id: 'onl-' + m.id, date: state.createdAt, online: true });
      for (const uid of [m.owner_id, m.guest_id]) {
        db.prepare(`
          INSERT INTO synced_games (id, owner_id, game, date, created_at, updated_at)
          VALUES (?,?,?,?,?,?)
          ON CONFLICT(id) DO UPDATE SET game=excluded.game, updated_at=excluded.updated_at
        `).run(rec.id + ':' + uid, uid, JSON.stringify(rec), rec.date, now, now);
      }
    } catch (e) { console.error('record failed', e); }
  } else {
    db.prepare('UPDATE matches SET state=?, updated_at=? WHERE id=?').run(JSON.stringify(state), now, m.id);
  }
  const m2 = db.prepare('SELECT * FROM matches WHERE id=?').get(m.id);
  res.json({ ...matchView(m2, req.user.id), event: { type: ev.type, message: ev.message } });
});

// ---------- Cloud-Sync ----------
app.post('/api/sync/games', auth, apiLimit, (req, res) => {
  const games = Array.isArray(req.body?.games) ? req.body.games.slice(0, 500) : [];
  const now = new Date().toISOString();
  let saved = 0;
  const removed = [];
  const isDeleted = db.prepare('SELECT 1 FROM deleted_games WHERE owner_id=? AND id=?');
  const ins = db.prepare(`
    INSERT INTO synced_games (id, owner_id, game, date, created_at, updated_at)
    VALUES (?,?,?,?,?,?)
    ON CONFLICT(id) DO UPDATE SET game=excluded.game, updated_at=excluded.updated_at
  `);
  for (const g of games) {
    if (!g || !g.id || !g.kind) continue;
    const gid = String(g.id).slice(0, 64);
    if (isDeleted.get(req.user.id, gid)) { removed.push(String(g.id)); continue; } // geloescht bleibt geloescht
    const body = JSON.stringify(g);
    ins.run(gid, req.user.id, body, g.date || now, now, now);
    saved++;
    // KAY 11.11.: lokale Spiele auch den BETEILIGTEN Spielern zustellen,
    // damit Statistik + Vergleich lokal UND im Netzwerk identisch sind.
    for (const uid of participantIds(g, req.user.id)) {
      if (isDeleted.get(uid, gid)) continue; // Empfaenger hat dieses Spiel geloescht
      ins.run(gid.slice(0, 48) + ':' + uid, uid, body, g.date || now, now, now);
    }
  }
  res.json({ ok: true, saved, removed });
});

// Eigene Spiele loeschen. Das Geraet uebernimmt die Loeschung beim naechsten Sync
// (Push antwortet mit "removed"), damit nichts zurueckgespuehlt wird.
app.post('/api/sync/games/delete', auth, apiLimit, (req, res) => {
  const ids = [...new Set((Array.isArray(req.body?.ids) ? req.body.ids : []).map(x => String(x || '').slice(0, 64)))].slice(0, 500);
  const now = new Date().toISOString();
  const del = db.prepare('DELETE FROM synced_games WHERE owner_id=? AND id=?');
  const mark = db.prepare('INSERT OR IGNORE INTO deleted_games (owner_id, id, deleted_at) VALUES (?,?,?)');
  let removed = 0;
  for (const id of ids) {
    if (!id) continue;
    removed += Number(del.run(req.user.id, id).changes);
    mark.run(req.user.id, id, now);
  }
  res.json({ ok: true, removed });
});

// Beteiligte Accounts eines Games: accountIds (falls bekannt) + Namen, die zu
// Accounts passen — aber NUR eigene oder befreundete (keine Fremd-Zuordnung).
function participantIds(g, uploaderId) {
  const ids = new Set();
  const isFriend = db.prepare('SELECT 1 FROM friendships WHERE user_id=? AND friend_id=?');
  const byName = db.prepare('SELECT id FROM users WHERE name=?');
  for (const pid of g.accountIds || []) {
    const n = Number(pid);
    if (Number.isInteger(n) && n > 0) ids.add(n);
  }
  for (const p of g.players || []) {
    const u = byName.get(String(p).slice(0, 24));
    if (u) ids.add(u.id);
  }
  const out = [];
  for (const id of ids) {
    if (id === uploaderId) continue;
    if (id === 0 || !isFriend.get(uploaderId, id)) continue; // nur echte Freunde
    out.push(id);
  }
  return out;
}

app.get('/api/sync/games', auth, (req, res) => {
  const since = String(req.query.since || '');
  const rows = since
    ? db.prepare('SELECT game FROM synced_games WHERE owner_id=? AND updated_at > ? ORDER BY updated_at LIMIT 500').all(req.user.id, since)
    : db.prepare('SELECT game FROM synced_games WHERE owner_id=? ORDER BY date LIMIT 1000').all(req.user.id);
  const pend = db.prepare(
    'SELECT id, session_json FROM pending_session_restores WHERE owner_id=? AND delivered_at IS NULL ORDER BY created_at DESC LIMIT 1'
  ).get(req.user.id);
  const out = { games: rows.map(r => JSON.parse(r.game)), now: new Date().toISOString() };
  if (pend) {
    try { out.restoreSession = { id: pend.id, session: JSON.parse(pend.session_json) }; } catch (e) {}
  }
  res.json(out);
});

app.post('/api/sync/restore-ack', auth, apiLimit, (req, res) => {
  const id = String(req.body?.id || '').slice(0, 80);
  if (!id) return res.status(400).json({ error: 'id fehlt' });
  const r = db.prepare('UPDATE pending_session_restores SET delivered_at=? WHERE id=? AND owner_id=? AND delivered_at IS NULL')
    .run(new Date().toISOString(), id, req.user.id);
  res.json({ ok: true, acked: Number(r.changes) });
});

// ---------- Errors ----------
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: 'Serverfehler' });
});

if (process.env.DART_NO_LISTEN !== '1') {
  app.listen(PORT, '127.0.0.1', () => console.log(`dartpro-api on 127.0.0.1:${PORT}`));
}

export { app, db };
