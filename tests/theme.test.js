// KAY 13.12.2026: Hell-Modus entfernt, die App ist nur noch dunkel.
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { getTheme, resolveTheme } from '../public/js/theme.js';

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

describe('Nur Dunkel', () => {
  it('Theme ist immer dark, egal was gespeichert war', () => {
    expect(getTheme()).toBe('dark');
    expect(resolveTheme('light')).toBe('dark');
    expect(resolveTheme('auto')).toBe('dark');
  });
  it('kein Hell-CSS mehr eingebunden oder vorgeladen', () => {
    expect(read('public/index.html')).not.toMatch(/light\.css|classList\.add\('light'\)/);
    expect(read('public/sw.js')).not.toMatch(/light\.css/);
    expect(existsSync(new URL('../public/css/light.css', import.meta.url))).toBe(false);
  });
  it('Profil bietet keinen Hell/Dunkel-Schalter mehr an', () => {
    const p = read('public/js/views/profile.js');
    expect(p).not.toMatch(/\['light'/);
    expect(p).not.toMatch(/setTheme/);
  });
});
