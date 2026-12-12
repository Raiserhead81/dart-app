import { describe, it, expect } from 'vitest';
import { lightDecl, lightColor, lightStyle, resolveTheme } from '../public/js/theme.js';

describe('Apple-Premium Light/Dark Theme Mapping', () => {
  it('Primaerfarbe Gold nach Rolle: Flaeche #E5A900, Text #9E7300, Linie #E5A900', () => {
    expect(lightDecl('background', '#ffc247')).toBe('#e5a900');
    expect(lightDecl('color', '#FFC247')).toBe('#9e7300');
    expect(lightDecl('border', '1px solid #ffc247')).toBe('1px solid #e5a900');
    expect(lightDecl('box-shadow', '0 0 0 1px rgba(255,194,71,.4)')).toBe('0 0 0 1px rgba(229,169,0,.4)');
  });
  it('Exakte Dark -> Light Farbpalette', () => {
    expect(lightColor('#101722')).toBe('#f5f7fa');
    expect(lightColor('#1b2635')).toBe('#ffffff');
    expect(lightColor('#2b394b')).toBe('#e5e9f0');
    expect(lightColor('#f5f7fa')).toBe('#172033');
    expect(lightColor('#a5b0c0')).toBe('#687386');
    expect(lightColor('#39c995')).toBe('#159b70');
    expect(lightColor('rgba(16,23,34,.95)')).toBe('rgba(245,247,250,.95)');
  });
  it('Unveraenderte Fremdfarben bleiben erhalten', () => {
    expect(lightColor('#ff7f2a #c8102e')).toBe('#ff7f2a #c8102e');
  });
  it('Inline-Style uebersetzt jede Eigenschaft nach Rolle', () => {
    expect(lightStyle('color:#ffc247;background:#ffc247')).toBe('color:#9e7300;background:#e5a900');
  });
  it('resolveTheme unterstuetzt dark, light und auto', () => {
    expect(resolveTheme('dark')).toBe('dark');
    expect(resolveTheme('light')).toBe('light');
    expect(resolveTheme('auto')).toBe('dark'); // Node ohne matchMedia
  });
});
