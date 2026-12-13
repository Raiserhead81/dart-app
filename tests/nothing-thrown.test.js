import { describe, it, expect } from 'vitest';
import { nothingThrown } from '../src/storage.js';

describe('nothingThrown: leere Spiele nicht speichern (KAY 13.12.)', () => {
  it('X01 ohne Darts = leer, mit Darts = nicht leer', () => {
    expect(nothingThrown('x01', {}, { results: [{ darts: 0 }, { darts: 0 }] })).toBe(true);
    expect(nothingThrown('x01', {}, { results: [{ darts: 3 }, { darts: 0 }] })).toBe(false);
  });
  it('Cricket: Marks oder Punkte zaehlen als geworfen', () => {
    expect(nothingThrown('cricket', { marks: [{ 20: 0 }, { 20: 0 }], points: [0, 0] })).toBe(true);
    expect(nothingThrown('cricket', { marks: [{ 20: 1 }, { 20: 0 }], points: [0, 0] })).toBe(false);
  });
  it('Killer und Halve-It', () => {
    expect(nothingThrown('killer', { marks: [0, 0] })).toBe(true);
    expect(nothingThrown('killer', { marks: [2, 0] })).toBe(false);
    expect(nothingThrown('halveit', { round: 0, dartsInTurn: 0, hits: [0], points: [0] })).toBe(true);
    expect(nothingThrown('halveit', { round: 0, dartsInTurn: 1, hits: [0], points: [0] })).toBe(false);
  });
  it('play.js speichert nur, wenn geworfen wurde', async () => {
    const fs = await import('node:fs');
    const src = fs.readFileSync(new URL('../public/js/views/play.js', import.meta.url), 'utf8');
    expect((src.match(/aborted && nothingThrown\(/g) || []).length).toBe(4);
  });
});
