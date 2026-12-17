import { describe, it, expect } from 'vitest';
import { visitSequence, endSequence, GAP_DART, GAP_AFTER_DARTS, GAP_CHECKOUT, GAP_APPLAUSE } from '../src/caller-sequence.js';

const ids = seq => seq.map(s => s.clipId);

describe('Caller-Sequenz (KAY 02.12.: nur Momente)', () => {

  it('GAP-Konstanten (KAY 02.12.)', () => {
    expect(GAP_DART).toBe(220);
    expect(GAP_AFTER_DARTS).toBe(400);
    expect(GAP_CHECKOUT).toBe(350);
    expect(GAP_APPLAUSE).toBe(200);
  });

  it('Gay: 1+5+20 in beliebiger Reihenfolge => exakt ph-gay', () => {
    for (const labels of [['s1', 's5', 's20'], ['s20', 's1', 's5'], ['s5', 's20', 's1']]) {
      const seq = visitSequence({ labels, rest: 475, points: 26 });
      expect(ids(seq)).toEqual(['ph-gay']);
      expect(seq[0].gapBeforeMs).toBe(0);
    }
  });

  it('Gay AUCH beim Bust', () => {
    const seq = visitSequence({ labels: ['s1', 's5', 's20'], rest: 26, bust: true, points: 0 });
    expect(ids(seq)).toEqual(['ph-gay']);
  });

  it('GayFriends: s1,s5,t20 in beliebiger Reihenfolge => ph-gay-friends', () => {
    for (const labels of [['s1', 's5', 't20'], ['t20', 's1', 's5'], ['s5', 't20', 's1']]) {
      expect(ids(visitSequence({ labels, rest: 435, points: 66 }))).toEqual(['ph-gay-friends']);
    }
  });

  it('GayFriends AUCH beim Bust', () => {
    expect(ids(visitSequence({ labels: ['t20', 's1', 's5'], rest: 5, bust: true, points: 0 })))
      .toEqual(['ph-gay-friends']);
  });

  it('noin => ph-din', () => {
    expect(ids(visitSequence({ labels: ['noin', 'noin', 'noin'], rest: 501, points: 0, noin: true })))
      .toEqual(['ph-din2']);
  });

  it('visit180 (3xT20) => ph-180, auch beim Bust', () => {
    const seq = visitSequence({ labels: ['t20', 't20', 't20'], rest: 321, visit180: true });
    expect(ids(seq)).toEqual(['ph-180']);
    const bust = visitSequence({ labels: ['t20', 't20', 't20'], rest: 180, bust: true, visit180: true, points: 0 });
    expect(ids(bust)).toEqual(['ph-180']);
  });

  it('Bust ohne Spezialmoment => ph-bust', () => {
    expect(ids(visitSequence({ labels: ['t20'], rest: 501, bust: true, points: 0 })))
      .toEqual(['ph-ns-1']); // KAY 09.12.: kein 'BUST!' mehr — 'No score!' (echte Caller)
  });

  it('KAY 09.12.: Bust = No-Score-Variante + Rest als Zahl; nie ph-bust', () => {
    const seen = new Set();
    for (let rest = 2; rest <= 170; rest++) {
      const seq = visitSequence({ labels: ['t20'], rest, bust: true, points: 0 });
      const [a, b] = ids(seq);
      expect(a).toMatch(/^ph-ns-[1-5]$/);
      seen.add(a);
      // Rest 2..180: Zahl dahinter, Groesser: nur die Phrase
      if (rest <= 180) expect(b).toBe('sc-' + rest); else expect(b).toBeUndefined();
      expect(ids(seq)).not.toContain('ph-bust');
    }
    expect(seen.size).toBe(5); // alle 5 Varianten kommen vor
    expect(visitSequence({ labels: ['s5'], rest: 1, bust: true, points: 0 })).toEqual([{ clipId: 'ph-ns-1', gapBeforeMs: 0 }]);
    expect(visitSequence({ labels: ['t20'], rest: 501, bust: true, points: 0 })).toEqual([{ clipId: 'ph-ns-1', gapBeforeMs: 0 }]);
    expect(visitSequence({ labels: ['s20', 's20'], rest: 40, bust: true, points: 0 })[1].gapBeforeMs).toBe(280);
  });

  it('Low Score: points 1..9 => ph-low-1..5 rotierend (points-1)%5+1', () => {
    expect(visitSequence({ labels: ['s3', 's2', 's1'], rest: 444, points: 6 })[0].clipId).toBe('ph-low-1');
    expect(visitSequence({ labels: ['s1', 'miss', 'miss'], rest: 499, points: 1 })[0].clipId).toBe('ph-low-1');
    expect(visitSequence({ labels: ['s5', 's4', 'miss'], rest: 491, points: 9 })[0].clipId).toBe('ph-low-4');
    expect(visitSequence({ labels: ['s2', 's2', 's1'], rest: 495, points: 5 })[0].clipId).toBe('ph-low-5');
    expect(visitSequence({ labels: ['s3', 's3', 's3'], rest: 442, points: 9 })[0].clipId).toBe('ph-low-4');
    expect(visitSequence({ labels: ['s3', 's3', 'miss'], rest: 495, points: 6 })[0].clipId).toBe('ph-low-1');
  });

  it('Normaler Visit (10..180) => SUMMEN-Clip sc-<points>', () => {
    expect(visitSequence({ labels: ['s20', 's19', 's18'], rest: 444, points: 57 }))
      .toEqual([{ clipId: 'sc-57', gapBeforeMs: 0 }]);
    expect(visitSequence({ labels: ['s20', 's20', 's20'], rest: 441, points: 60 }))
      .toEqual([{ clipId: 'sc-60', gapBeforeMs: 0 }]);
    expect(visitSequence({ labels: ['t19', 's20', 's5'], rest: 417, points: 82 }))
      .toEqual([{ clipId: 'sc-82', gapBeforeMs: 0 }]);
    expect(visitSequence({ labels: ['s10', 'miss', 'miss'], rest: 491, points: 10 }))
      .toEqual([{ clipId: 'sc-10', gapBeforeMs: 0 }]);
  });

  it('KEIN rest-/visit-/co-Clip mehr (sc-Summe erlaubt)', () => {
    const seq = visitSequence({ labels: ['s20', 's20'], rest: 40, points: 40 }, 'dx-D20-match');
    expect(seq).toEqual([{ clipId: 'sc-40', gapBeforeMs: 0 }]);
    expect(visitSequence({ labels: ['t20', 't15'], rest: 96, points: 45 }, 'co-96'))
      .toEqual([{ clipId: 'sc-45', gapBeforeMs: 0 }]);
    for (const s of [
      ...visitSequence({ labels: ['s1', 's5', 's20'], rest: 475, points: 26 }),
      ...visitSequence({ labels: ['t20'], rest: 501, bust: true, points: 0 })
    ]) {
      expect(s.clipId).not.toMatch(/^(rest-|visit-|co-)/);
    }
  });

  it('KAY 11.12.: Leg-Gewinn = nur gameshot-high + applause (kein Legstand, kein Piep)', () => {
    const seq = endSequence({ matchOver: false, legsWonMe: 2, legsWonOpp: 1, applause: true });
    expect(ids(seq)).toEqual(['ph-gameshot-high', 'clap']); // KAY 17.12.: nach dem Leg nur kurzes Klatschen
    expect(seq[1].gapBeforeMs).toBe(GAP_APPLAUSE);
    expect(seq[1].volume).toBeCloseTo(0.4);
    expect(seq[1].playMs).toBeUndefined(); // Klatschen laeuft komplett (1,6 s)
  });

  it('Match-Ende: gameshot-high, ph-match, laengerer Applaus; Applaus aus => kein applause', () => {
    const seq = endSequence({ matchOver: true, applause: true });
    expect(ids(seq)).toEqual(['ph-gameshot-high', 'ph-match', 'applause']);
    expect(seq[2].playMs).toBe(5000);
    expect(endSequence({ matchOver: false, applause: false }).some(s => s.clipId === 'applause' || s.clipId === 'clap')).toBe(false);
  });
});

describe('KAY 17.12.: unter 50 Rest kein Spruch', () => {
  it('kleine Aufnahme mit Rest < 50 = nur die Zahl', () => {
    expect(visitSequence({ labels: ['s3', 's1', 's1'], points: 5, rest: 40 }).map(s => s.clipId)).toEqual(['sc-5']);
    expect(visitSequence({ labels: ['s3'], points: 3, rest: 32 }, { fun: false }).map(s => s.clipId)).toEqual(['sc-3']);
  });
  it('kleine Aufnahme mit hohem Rest = weiterhin Spruch', () => {
    expect(visitSequence({ labels: ['s3', 's1', 's1'], points: 5, rest: 300 })[0].clipId).toMatch(/^ph-low-/);
  });
});

describe('KAY 17.12.: ab 100 euphorisch', () => {
  it('100..179 = visit-Clip, 99 = normale Zahl', () => {
    expect(ids(visitSequence({ labels: ['t20', 't20', 's20'], points: 140, rest: 200 }))).toEqual(['visit-140']);
    expect(ids(visitSequence({ labels: ['t20', 's20', 's19'], points: 99, rest: 200 }))).toEqual(['sc-99']);
  });
});
