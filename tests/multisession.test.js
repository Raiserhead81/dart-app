import { describe, it, expect } from 'vitest';
import {
  sessionMeta, openGames, parkActiveSession, resumeParkedSession, discardParkedSession
} from '../src/multisession.js';

const x01 = (start, names, legsWon, date) => ({
  type: 'x01',
  date,
  state: { start, doubleOut: true, players: names.map(name => ({ name })), legsWon, finished: false }
});

describe('Mehrere lokale Spiele parallel', () => {
  it('sessionMeta: Spieler, Modus, Spielstand', () => {
    const m = sessionMeta(x01(501, ['Kay', 'marcelincio'], [1, 3], '2026-12-12T10:00:00Z'), () => 'k1');
    expect(m).toMatchObject({ key: 'k1', players: ['Kay', 'marcelincio'], typeLabel: '501 DO', score: '1 : 3', finished: false });
    expect(sessionMeta({ type: 'cricket', state: { players: [{ name: 'Kay' }], marks: [0] } }).typeLabel).toBe('Cricket');
  });

  it('parken: aktives Spiel weicht einem neuen und bleibt fortsetzbar', () => {
    const st = { session: x01(501, ['Kay', 'marcelincio'], [1, 3]) };
    expect(parkActiveSession(st, () => 'a')).toBe(true);
    expect(st.session).toBeNull();
    expect(openGames(st).map(g => g.key)).toEqual(['a']);
    st.session = x01(301, ['Kay', 'Tom'], [0, 0]);
    expect(openGames(st, () => 'b').map(g => [g.key, g.active])).toEqual([['b', true], ['a', false]]);
  });

  it('fortsetzen: gewaehltes Spiel aktiv, bisher aktives parkt', () => {
    const st = { session: x01(301, ['Kay', 'Tom'], [0, 0]) };
    parkActiveSession(st, () => 'alt');
    st.session = x01(501, ['Kay'], [2]);
    expect(resumeParkedSession(st, 'alt', () => 'b')).toBe(true); // 'b' = Key des bisher aktiven Spiels
    expect(st.session.key).toBe('alt');
    expect(st.session.state.players.map(p => p.name)).toEqual(['Kay', 'Tom']);
    expect(st.parkedSessions.map(s => s.key)).toEqual(['b']);
    expect(resumeParkedSession(st, 'gibt-es-nicht')).toBe(false);
  });

  it('verwerfen entfernt nur das gewaehlte Spiel', () => {
    const st = { session: null, parkedSessions: [x01(501, ['A'], [0]), x01(501, ['B'], [0])] };
    const key = sessionMeta(st.parkedSessions[0], () => 'x').key;
    expect(discardParkedSession(st, key)).toBe(true);
    expect(st.parkedSessions.map(s => s.state.players[0].name)).toEqual(['B']);
    expect(discardParkedSession(st, key)).toBe(false);
  });

  it('beendete Spiele werden nicht geparkt und tauchen nicht in der Liste auf', () => {
    const fertig = x01(501, ['Kay'], [3]);
    fertig.state.finished = true;
    const st = { session: fertig };
    expect(parkActiveSession(st)).toBe(false);
    expect(st.session).toBe(fertig);
    expect(openGames(st)).toEqual([]);
  });
});
