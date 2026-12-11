import { describe, it, expect, beforeEach } from 'vitest';
import { getLang, setLang, isEn, L, fmtDec } from '../src/i18n.js';

describe('i18n (DE/EN)', () => {
  beforeEach(() => {
    setLang('de');
  });

  it('wechselt sauber zwischen Deutsch und Englisch', () => {
    expect(getLang()).toBe('de');
    expect(isEn()).toBe(false);
    expect(L('Spielen', 'Play')).toBe('Spielen');
    expect(fmtDec(62.4)).toBe('62,4');

    setLang('en');
    expect(getLang()).toBe('en');
    expect(isEn()).toBe(true);
    expect(L('Spielen', 'Play')).toBe('Play');
    expect(fmtDec(62.4)).toBe('62.4');
  });

  it('ignoriert ungueltige Sprachcodes und faellt auf de zurueck', () => {
    setLang('en');
    setLang('fr');
    expect(getLang()).toBe('de');
  });
});
