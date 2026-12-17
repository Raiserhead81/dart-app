// Simuliert ein realistisches X01-Match (deterministisch per Seed) fuer Statistik-Tests + UI-Proben.
import { newX01, applyDart } from '../../src/x01.js';
import { parseThrowInput } from '../../src/segments.js';

export function simMatch({ players = ['Raiserhead', 'marcelincio'], firstTo = 2, setsTo = 3, seed = 7, skill = [0.55, 0.45] } = {}) {
  let s = seed;
  const rnd = () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; };
  const st = newX01({ players, start: 501, firstTo, setsTo, createdAt: '2026-12-17T19:00:00.000Z' });
  let guard = 0;
  while (!st.finished && guard++ < 20000) {
    const p = st.current, rest = st.leg.remaining[p], sk = skill[p];
    let code;
    if (rest <= 40 && rest % 2 === 0) code = rnd() < sk * 0.6 ? 'D' + rest / 2 : (rnd() < 0.5 ? 'S' + rest / 2 : 'miss');
    else if (rest === 50) code = rnd() < sk * 0.3 ? 'DB' : 'S25';
    else if (rest <= 60) { const need = rest - 32; code = need > 0 && need <= 20 ? 'S' + need : 'S' + (rest % 2 ? 1 : 2); }
    else { const r = rnd(); code = r < sk * 0.35 ? 'T20' : r < 0.85 ? 'S20' : r < 0.93 ? 'S5' : 'S1'; }
    const t = parseThrowInput(code) || parseThrowInput('miss');
    applyDart(st, t);
  }
  return st;
}
