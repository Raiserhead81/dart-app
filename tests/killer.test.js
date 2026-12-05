import { describe, it, expect } from 'vitest';
import { newKiller, killerChooseField, applyKillerDart } from '../src/killer.js';

function readyState() {
  const st = newKiller({ players: ['A', 'B'] });
  killerChooseField(st, 20);
  killerChooseField(st, 19);
  return st;
}
const hit = n => ({ n, k: 'S', v: n });
const miss = { n: 0, k: 'miss', v: 0 };

describe('Killer', () => {
  it('startet in phase wahl, 3 Leben', () => {
    const st = newKiller({ players: ['A', 'B'] });
    expect(st.phase).toBe('wahl');
    expect(st.lives).toEqual([3, 3]);
  });

  it('belegtes Feld -> taken, vollstaendig -> spiel', () => {
    const st = newKiller({ players: ['A', 'B'] });
    expect(killerChooseField(st, 20).type).toBe('ok');
    expect(killerChooseField(st, 20).type).toBe('taken');
    killerChooseField(st, 19);
    expect(st.phase).toBe('spiel');
  });

  it('3x eigenes Feld -> KILLER', () => {
    const st = readyState();
    for (let i = 0; i < 3; i++) applyKillerDart(st, hit(20));
    expect(st.marks[0]).toBe(3);
  });

  it('Killer trifft fremdes Feld -> Opfer -1 Leben', () => {
    const st = readyState();
    for (let i = 0; i < 3; i++) applyKillerDart(st, hit(20)); // A wird Killer
    for (let i = 0; i < 3; i++) applyKillerDart(st, miss);    // B verpasst
    applyKillerDart(st, hit(19));                              // A trifft Bs Feld
    expect(st.lives[1]).toBe(2);
  });

  it('Killer trifft eigenes Feld -> eigenes Leben weg', () => {
    const st = readyState();
    for (let i = 0; i < 3; i++) applyKillerDart(st, hit(20)); // A Killer
    for (let i = 0; i < 3; i++) applyKillerDart(st, miss);    // B
    applyKillerDart(st, hit(20));                              // A trifft EIGENES Feld
    expect(st.lives[0]).toBe(2);
  });

  it('letzter Lebender gewinnt', () => {
    const st = readyState();
    for (let i = 0; i < 3; i++) applyKillerDart(st, hit(20)); // A Killer
    for (let i = 0; i < 3; i++) applyKillerDart(st, miss);    // B verpasst
    let ev;
    for (let i = 0; i < 3; i++) ev = applyKillerDart(st, hit(19)); // A toetet B
    expect(st.lives[1]).toBe(0);
    expect(st.finished).toBe(true);
    expect(st.winner).toBe(0);
    expect(ev.type).toBe('match');
  });
});
