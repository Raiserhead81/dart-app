import { describe, it, expect } from 'vitest';
import { newTraining, applyBogeyAnswer } from '../src/training.js';

const BOGEYS = new Set([159, 162, 163, 165, 166, 168, 169]);

describe('Bogey-Quiz', () => {
  it('newTraining: 12 Fragen, 5 Bogeys, 7 normale', () => {
    const s = newTraining('bogey');
    expect(s.fragen.length).toBe(12);
    expect(s.fragen.filter(r => BOGEYS.has(r)).length).toBe(5);
    expect(s.fragen.filter(r => !BOGEYS.has(r)).length).toBe(7);
    expect(s.idx).toBe(0);
    expect(s.score).toBe(0);
    expect(s.finished).toBe(false);
  });

  it('159 + nein = richtig, score 1', () => {
    const s = newTraining('bogey');
    s.fragen[0] = 159;
    const res = applyBogeyAnswer(s, false);
    expect(res.type).toBe('ok');
    expect(s.score).toBe(1);
    expect(s.idx).toBe(1);
    expect(s.last.richtig).toBe(true);
    expect(s.last.route).toBe('nicht finishbar');
  });

  it('96 + nein = falsch, score bleibt', () => {
    const s = newTraining('bogey');
    s.fragen[0] = 96;
    applyBogeyAnswer(s, false);
    expect(s.score).toBe(0);
    expect(s.last.richtig).toBe(false);
    expect(s.last.route).not.toBe('nicht finishbar');
  });

  it('96 + ja = richtig', () => {
    const s = newTraining('bogey');
    s.fragen[0] = 96;
    applyBogeyAnswer(s, true);
    expect(s.score).toBe(1);
    expect(s.last.richtig).toBe(true);
  });

  it('nach 12 Antworten done', () => {
    const s = newTraining('bogey');
    let res;
    for (let i = 0; i < 12; i++) res = applyBogeyAnswer(s, true);
    expect(res.type).toBe('done');
    expect(s.finished).toBe(true);
    expect(s.idx).toBe(12);
    expect(s.throws.length).toBe(12);
    expect(res.message).toMatch(/ von 12 richtig$/);
  });
});
