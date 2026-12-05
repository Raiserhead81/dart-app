import { describe, it, expect } from 'vitest';
import { lightDecl, lightColor, lightStyle } from '../public/js/theme.js';

describe('Hell-Modus Farblogik', () => {
  it('Akzent nach Rolle: Flaeche Champagner, Schrift dunkles Messing, Linie Messing', () => {
    expect(lightDecl('background', '#c9ab72')).toBe('#c9ab72');
    expect(lightDecl('color', '#C9AB72')).toBe('#85621f');
    expect(lightDecl('border', '1px solid #c9ab72')).toBe('1px solid #a37d36');
    expect(lightDecl('box-shadow', '0 0 0 1px rgba(201,171,114,.4)')).toBe('0 0 0 1px rgba(163,125,54,.4)');
  });
  it('dunkle Schrift auf Gold bleibt dunkel (lesbar)', () => {
    expect(lightDecl('color', '#1a160c')).toBe('#1a160c');
  });
  it('Gruende werden Creme, Schrift dunkelgruen, Alpha bleibt', () => {
    expect(lightColor('#0c1712')).toBe('#f4efe2');
    expect(lightColor('#f3ecdb')).toBe('#15271d');
    expect(lightColor('rgba(12,23,18,.95)')).toBe('rgba(244,239,226,.95)');
  });
  it('unbekannte Farben (Spielerfarben, Rot) bleiben', () => {
    expect(lightColor('#ff7f2a #c8102e')).toBe('#ff7f2a #c8102e');
  });
  it('style-Attribut wird je Eigenschaft gemappt', () => {
    expect(lightStyle('color:#c9ab72;background:#c9ab72')).toBe('color:#85621f;background:#c9ab72');
  });
});
