// API-Integrationstests: In-Memory-DB, echte HTTP-Aufrufe gegen die Express-App.
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { app } from '../server/index.js';
import { outbox } from '../server/mail.js';

let server, base;
const D = { k: 'double', n: 16, v: 32 };
const T20 = { k: 'triple', n: 20, v: 60 };
const S9 = { k: 'single', n: 9, v: 9 };

async function call(path, { method = 'GET', token, body } = {}) {
  const res = await fetch(base + '/api' + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
    body: body ? JSON.stringify(body) : undefined
  });
  return { status: res.status, data: await res.json().catch(() => ({})) };
}

beforeAll(async () => {
  await new Promise(resolve => {
    server = app.listen(0, '127.0.0.1', resolve);
  });
  base = `http://127.0.0.1:${server.address().port}`;
});

afterAll(async () => { await new Promise(r => server.close(r)); });

describe('health + auth', () => {
  it('health ohne Auth', async () => {
    const r = await call('/health');
    expect(r.status).toBe(200);
    expect(r.data.ok).toBe(true);
  });

  it('register + login + me', async () => {
    const reg = await call('/auth/register', { method: 'POST', body: { name: 'KayTest', password: 'langespasswort1', email: 'kaytest@test.de' } });
    expect(reg.status).toBe(200);
    expect(reg.data.friendCode).toMatch(/^\d{6}$/);
    const me = await call('/auth/me', { token: reg.data.token });
    expect(me.data.name).toBe('KayTest');
    const login = await call('/auth/login', { method: 'POST', body: { name: 'KayTest', password: 'langespasswort1', email: 'kaytest@test.de' } });
    expect(login.data.token).toBeTruthy();
    const bad = await call('/auth/login', { method: 'POST', body: { name: 'KayTest', password: 'falsch', email: 'kaytest@test.de' } });
    expect(bad.status).toBe(401);
    const short = await call('/auth/register', { method: 'POST', body: { name: 'X2', password: 'kurz', email: 'x2@test.de' } });
    expect(short.status).toBe(400);
  });
});

describe('Freunde + Rangliste', () => {
  let a, b, c;
  beforeAll(async () => {
    a = (await call('/auth/register', { method: 'POST', body: { name: 'Anna', password: 'langespasswort1', email: 'anna@test.de' } })).data;
    b = (await call('/auth/register', { method: 'POST', body: { name: 'Ben', password: 'langespasswort1', email: 'ben@test.de' } })).data;
    c = (await call('/auth/register', { method: 'POST', body: { name: 'Cem', password: 'langespasswort1', email: 'cem@test.de' } })).data;
  });

  it('Freundschaft per Code, beidseitig', async () => {
    const add = await call('/friends', { method: 'POST', token: a.token, body: { code: b.friendCode } });
    expect(add.status).toBe(200);
    const listA = await call('/friends', { token: a.token });
    expect(listA.data.some(f => f.name === 'Ben')).toBe(true);
    const listB = await call('/friends', { token: b.token });
    expect(listB.data.some(f => f.name === 'Anna')).toBe(true);
  });

  it('Fremde Konten koennen nicht gescoped werden: C sieht weder Annas noch Bens Matches', async () => {
    const m = await call('/matches', { method: 'POST', token: a.token, body: { friendId: b.userId, config: { start: 101, firstTo: 1 } } });
    expect(m.status).toBe(200);
    const peek = await call('/matches/' + m.data.matchId, { token: c.token });
    expect(peek.status).toBe(404);
    // C kann nicht auf B wirfen
    const thr = await call(`/matches/${m.data.matchId}/throws`, { method: 'POST', token: c.token, body: { dart: T20 } });
    expect(thr.status).toBe(404);
  });

  it('Online-Match: nur am Zug wirfen, Leg zu Ende, beide bekommen Sync-Game', async () => {
    const m = await call('/matches', { method: 'POST', token: a.token, body: { friendId: b.userId, config: { start: 101, firstTo: 1 } } });
    const id = m.data.matchId;
    // Ben (Gast, Index 1) ist NICHT am Zug
    const wrong = await call(`/matches/${id}/throws`, { method: 'POST', token: b.token, body: { dart: T20 } });
    expect(wrong.status).toBe(409);
    // Anna: T20 -> 41, dann T20 -> BUST (Turn an Ben)
    const t1 = await call(`/matches/${id}/throws`, { method: 'POST', token: a.token, body: { dart: T20 } });
    expect(t1.data.state.leg.remaining[0]).toBe(41);
    const turn = await call(`/matches/${id}/throws`, { method: 'POST', token: a.token, body: { dart: T20 } });
    expect(turn.data.event.type).toBe('bust');
    expect(turn.data.state.current).toBe(1);
    // Ben: 3x S20 -> 101-60=41, Turn zurueck an Anna
    const bThr = await call(`/matches/${id}/throws`, { method: 'POST', token: b.token, body: { dart: { k: 'single', n: 20, v: 20 } } });
    expect(bThr.status).toBe(200);
    expect(bThr.data.state.current).toBe(1);
    await call(`/matches/${id}/throws`, { method: 'POST', token: b.token, body: { dart: { k: 'single', n: 20, v: 20 } } });
    const b3 = await call(`/matches/${id}/throws`, { method: 'POST', token: b.token, body: { dart: { k: 'single', n: 20, v: 20 } } });
    expect(b3.data.state.current).toBe(0);
    expect(b3.data.state.leg.remaining[1]).toBe(41);
    // Anna (Rest 101 nach Bust): T20 (41) -> S9 (32) -> D16 -> Match
    await call(`/matches/${id}/throws`, { method: 'POST', token: a.token, body: { dart: T20 } });
    const t3 = await call(`/matches/${id}/throws`, { method: 'POST', token: a.token, body: { dart: S9 } });
    expect(t3.data.state.leg.remaining[0]).toBe(32);
    const fin = await call(`/matches/${id}/throws`, { method: 'POST', token: a.token, body: { dart: D } });
    expect(fin.data.status).toBe('finished');
    expect(fin.data.winnerId).toBe(a.userId);
    // Sync-Bezug: Anna und Ben haben je ein online-Game
    const sa = await call('/sync/games', { token: a.token });
    const sb = await call('/sync/games', { token: b.token });
    const onlineA = sa.data.games.find(g => g.id === 'onl-' + id);
    const onlineB = sb.data.games.find(g => g.id === 'onl-' + id);
    expect(onlineA?.online).toBe(true);
    expect(onlineB?.online).toBe(true);
    const resA = onlineA.results.find(r => r.player === 'Anna');
    expect(resA.won).toBe(true);
    expect(resA.darts).toBe(5);
  });

  it('Rangliste enthaelt beide mit Avg', async () => {
    const r = await call('/ranking', { token: a.token });
    expect(r.status).toBe(200);
    const anna = r.data.find(x => x.name === 'Anna');
    expect(anna?.avg3).toBeGreaterThan(0);
  });

  it('Cloud-Sync: upsert per ID, nur eigene Spiele lesbar', async () => {
    const push = await call('/sync/games', {
      method: 'POST', token: a.token,
      body: { games: [{ id: 'g-local-1', kind: 'x01', date: '2026-10-22T10:00:00Z', results: [{ player: 'Anna', points: 101, darts: 3 }] }] }
    });
    expect(push.data.saved).toBe(1);
    const pullA = await call('/sync/games', { token: a.token });
    expect(pullA.data.games.some(g => g.id === 'g-local-1')).toBe(true);
    const pullB = await call('/sync/games', { token: b.token });
    expect(pullB.data.games.some(g => g.id === 'g-local-1')).toBe(false);
  });
  it('KAY 11.11.: lokales Spiel gegen FREUND wird dem Freund zugestellt (Statistik lokal+online)', async () => {
    const push = await call('/sync/games', {
      method: 'POST', token: a.token,
      body: { games: [{ id: 'g-share-1', kind: 'x01', date: '2026-11-11T20:00:00Z', players: ['Anna', 'Ben'], results: [{ player: 'Anna', points: 501, darts: 20, won: true }, { player: 'Ben', points: 400, darts: 20 }] }] }
    });
    expect(push.data.saved).toBe(1);
    const pullB = await call('/sync/games', { token: b.token });
    const got = pullB.data.games.find(g => String(g.id).startsWith('g-share-1'));
    expect(got?.players).toContain('Ben');            // Freund sieht das lokale Spiel
    expect(got?.results.some(r => r.player === 'Ben' && r.points === 400)).toBe(true);
    const pullC = await call('/sync/games', { token: c.token });
    expect(pullC.data.games.some(g => String(g.id).startsWith('g-share-1'))).toBe(false); // Unbefreundete: nichts
  });

  it('KAY 11.11.: Zuordnung auch per accountIds (Name egal)', async () => {
    await call('/sync/games', {
      method: 'POST', token: a.token,
      body: { games: [{ id: 'g-share-2', kind: 'x01', date: '2026-11-11T20:05:00Z', players: ['Anna', 'Spitzname'], accountIds: [a.userId, b.userId], results: [{ player: 'Anna', points: 301, darts: 15, won: true }, { player: 'Spitzname', points: 200, darts: 15 }] }] }
    });
    const pullB = await call('/sync/games', { token: b.token });
    expect(pullB.data.games.some(g => String(g.id).startsWith('g-share-2'))).toBe(true);
  });
});

describe('Passwort vergessen (05.12.)', () => {
  it('Registrierung ohne E-Mail wird abgelehnt', async () => {
    const r = await call('/auth/register', { method: 'POST', body: { name: 'OhneMail', password: 'langespasswort1' } });
    expect(r.status).toBe(400);
  });
  it('forgot -> Code per Mail -> reset -> Login mit neuem Passwort, alte Sessions weg', async () => {
    const reg = await call('/auth/register', { method: 'POST', body: { name: 'Vergesser', password: 'altespasswort1', email: 'vergesser@test.de' } });
    expect(reg.status).toBe(200);
    outbox.length = 0;
    const f = await call('/auth/forgot', { method: 'POST', body: { name: 'vergesser' } });
    expect(f.status).toBe(200);
    expect(outbox).toHaveLength(1);
    expect(outbox[0].to).toBe('vergesser@test.de');
    const code = outbox[0].html.match(/>(\d{6})</)[1];
    const wrong = await call('/auth/reset', { method: 'POST', body: { name: 'Vergesser', code: code === '000000' ? '111111' : '000000', password: 'neuespasswort1' } });
    expect(wrong.status).toBe(400);
    const ok = await call('/auth/reset', { method: 'POST', body: { name: 'Vergesser', code, password: 'neuespasswort1' } });
    expect(ok.status).toBe(200);
    expect(ok.data.token).toBeTruthy();
    expect((await call('/auth/me', { token: reg.data.token })).status).toBe(401);
    expect((await call('/auth/login', { method: 'POST', body: { name: 'Vergesser', password: 'altespasswort1' } })).status).toBe(401);
    expect((await call('/auth/login', { method: 'POST', body: { name: 'Vergesser', password: 'neuespasswort1' } })).status).toBe(200);
    const again = await call('/auth/reset', { method: 'POST', body: { name: 'Vergesser', code, password: 'drittespasswort' } });
    expect(again.status).toBe(400);
  });
  it('unbekanntes Konto: gleiche Antwort, keine Mail', async () => {
    outbox.length = 0;
    const f = await call('/auth/forgot', { method: 'POST', body: { name: 'gibtsnicht' } });
    expect(f.status).toBe(200);
    expect(outbox).toHaveLength(0);
  });
  it('nach 5 Fehlversuchen ist der Code gesperrt', async () => {
    await call('/auth/register', { method: 'POST', body: { name: 'Brute', password: 'langespasswort1', email: 'brute@test.de' } });
    outbox.length = 0;
    await call('/auth/forgot', { method: 'POST', body: { name: 'Brute' } });
    const code = outbox[0].html.match(/>(\d{6})</)[1];
    const falsch = code === '123456' ? '654321' : '123456';
    for (let i = 0; i < 5; i++) await call('/auth/reset', { method: 'POST', body: { name: 'Brute', code: falsch, password: 'neuespasswort1' } });
    const r = await call('/auth/reset', { method: 'POST', body: { name: 'Brute', code, password: 'neuespasswort1' } });
    expect(r.status).toBe(400);
  });
  it('E-Mail nachtragen (eingeloggt)', async () => {
    const reg = await call('/auth/register', { method: 'POST', body: { name: 'Nachtrag', password: 'langespasswort1', email: 'nachtrag@test.de' } });
    const r = await call('/auth/email', { method: 'PUT', token: reg.data.token, body: { email: 'neu@test.de' } });
    expect(r.status).toBe(200);
    const me = await call('/auth/me', { token: reg.data.token });
    expect(me.data.hasEmail).toBe(true);
  });
});

describe('Freunde-Direktvergleich (/api/friends/compare)', () => {
  it('liefert volle Stats inkl. lokalem Alias und dedupliziertem Head-to-Head', async () => {
    const u1 = await call('/auth/register', { method: 'POST', body: { name: 'KayCmp', password: 'passwort1234', email: 'kaycmp@test.de' } });
    const u2 = await call('/auth/register', { method: 'POST', body: { name: 'MarcelCmp', password: 'passwort1234', email: 'marcelcmp@test.de' } });
    expect(u1.status).toBe(200);
    expect(u2.status).toBe(200);
    const f = await call('/friends', { method: 'POST', token: u1.data.token, body: { code: u2.data.friendCode } });
    expect(f.status).toBe(200);

    // KayCmp spielt 1 Solo-Spiel unter lokalem Profilnamen "KayLokal" + 1 Duell gegen MarcelCmp
    const shared = {
      id: 'g-duell-1', kind: 'x01', date: '2026-12-10T18:30:00Z', label: '501 Double Out',
      players: ['KayCmp', 'MarcelCmp'],
      results: [
        { player: 'KayCmp', points: 1800, darts: 120, legsWon: 1, legsPlayed: 4, won: false, counts: { c100: 2, c140: 1, c180: 0 }, bestVisit: 140, checkouts: { hits: 1, attempts: 4 }, doubles: { hits: 1, attempts: 5 }, first9: { points: 180, darts: 9 } },
        { player: 'MarcelCmp', points: 1950, darts: 120, legsWon: 3, legsPlayed: 4, won: true, counts: { c100: 3, c140: 0, c180: 1 }, bestVisit: 180, checkouts: { hits: 3, attempts: 6 }, doubles: { hits: 3, attempts: 7 }, first9: { points: 210, darts: 9 } }
      ]
    };
    await call('/sync/games', {
      method: 'POST', token: u1.data.token,
      body: { games: [
        { id: 'g-solo-kay', kind: 'x01', date: '2026-12-09T18:00:00Z', label: '501', players: ['KayLokal'], results: [{ player: 'KayLokal', points: 501, darts: 27, legsWon: 1, legsPlayed: 1, won: true, bestVisit: 120, counts: { c100: 1, c140: 0, c180: 0 } }] },
        shared
      ] }
    });
    // MarcelCmp hat dasselbe Duell mit :uid-Suffix plus eigenes Solo-Spiel
    await call('/sync/games', {
      method: 'POST', token: u2.data.token,
      body: { games: [
        { ...shared, id: 'g-duell-1:99' },
        { id: 'g-solo-marcel', kind: 'x01', date: '2026-12-11T19:00:00Z', label: '501', players: ['MarcelCmp'], results: [{ player: 'MarcelCmp', points: 501, darts: 30, legsWon: 1, legsPlayed: 1, won: true, bestVisit: 100, counts: { c100: 1, c140: 0, c180: 0 } }] }
      ] }
    });

    const cmp = await call('/friends/compare', { token: u1.data.token });
    expect(cmp.status).toBe(200);
    expect(cmp.data.me.aliases).toEqual(expect.arrayContaining(['KayCmp', 'KayLokal']));
    expect(cmp.data.me.stats.games).toBe(2);
    expect(cmp.data.friends).toHaveLength(1);
    const mc = cmp.data.friends[0];
    expect(mc.name).toBe('MarcelCmp');
    expect(mc.stats.games).toBe(2);
    expect(mc.stats.counts.c180).toBe(1);
    expect(mc.h2h.games).toBe(1); // dedupliziert trotz :99 Suffix!
    expect(mc.h2h.winsA).toBe(0);
    expect(mc.h2h.winsB).toBe(1);
    expect(mc.h2h.legsA).toBe(1);
    expect(mc.h2h.legsB).toBe(3);
    expect(mc.h2h.matches).toHaveLength(1);
  });
});


describe('Geloeschte Spiele bleiben geloescht', () => {
  const reg = (name) => call('/auth/register', { method: 'POST', body: { name, password: 'passwort1234', email: name.toLowerCase() + '@test.de' } });
  const game = (id, player = 'DelX', darts = 12) => ({ id, kind: 'x01', date: '2026-12-01T10:00:00Z', players: [player], results: [{ player, points: 100, darts, legsWon: 0, legsPlayed: 1 }] });

  it('Delete-Endpoint: Pull frei, alter Push kommt nicht zurueck, fremde unberuehrt', async () => {
    const u = await reg('DelKay');
    const u2 = await reg('DelFremd');
    const t = u.data.token;
    await call('/sync/games', { method: 'POST', token: t, body: { games: [game('del-a'), game('del-b')] } });
    await call('/sync/games', { method: 'POST', token: u2.data.token, body: { games: [game('del-c', 'DelFremd')] } });

    const del = await call('/sync/games/delete', { method: 'POST', token: t, body: { ids: ['del-a', 'del-c'] } });
    expect(del.status).toBe(200);
    expect(del.data.removed).toBe(1); // nur eigenes

    let pull = await call('/sync/games', { token: t });
    expect(pull.data.games.map(g => g.id)).toEqual(['del-b']);

    // Altes Geraet pusht alle lokalen Spiele wieder
    const push = await call('/sync/games', { method: 'POST', token: t, body: { games: [game('del-a'), game('del-b')] } });
    expect(push.data.removed).toEqual(['del-a']);
    pull = await call('/sync/games', { token: t });
    expect(pull.data.games.map(g => g.id)).toEqual(['del-b']);

    const fremd = await call('/sync/games', { token: u2.data.token });
    expect(fremd.data.games.map(g => g.id)).toEqual(['del-c']);
  });

  it('?me= nimmt das eigene lokale Profil als Alias mit', async () => {
    const u = await reg('MeKay');
    const cmp = await call('/friends/compare?me=KayLokal', { token: u.data.token });
    expect(cmp.status).toBe(200);
    expect(cmp.data.me.aliases).toEqual(expect.arrayContaining(['MeKay', 'KayLokal']));
  });
});
