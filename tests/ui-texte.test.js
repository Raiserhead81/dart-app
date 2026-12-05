import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';

const DIRS = [
  path.resolve(__dirname, '../public/js/views'),
  path.resolve(__dirname, '../src')
];

// Pragmatischer Kommentar-Strip: /* */-Bloecke komplett raus, Zeilen die NUR // Kommentar sind raus
function stripComments(src) {
  return src
    .replace(/\/\*[\s\S]*?\*\//g, m => m.replace(/[^\n]/g, ' '))
    .split('\n')
    .map(line => /^\s*\/\//.test(line) ? '' : line)
    .join('\n');
}

// String-Literale ('...', "...", `...`) mit Zeilennummern extrahieren
function extractStrings(src) {
  const out = [];
  const re = /'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"|`((?:[^`\\]|\\.)*)`/g;
  let m;
  while ((m = re.exec(src)) !== null) {
    const s = m[1] ?? m[2] ?? m[3];
    if (s) out.push({ text: s, line: src.slice(0, m.index).split('\n').length });
  }
  return out;
}

const UMLAUT_RE = /[a-zA-Z]*?(fuer|ueber|oeglich|fuehr|naechst|zusaetzl|ausserd|ausser|laeuft|haeufig|frueh|oeffn|Uebersicht|duerf|moecht|verfueg|erhoeht|erhoehe|gespraech)[a-zA-Z]*/gi;
const WHITELIST = ['aktuell','eventuell','manuell','zuerst','neueste','aufbauen','genau','genaue','genauer','neue','neuer','neues','frische'];

function jsFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir)
    .filter(f => f.endsWith('.js') && fs.statSync(path.join(dir, f)).isFile())
    .map(f => path.join(dir, f));
}

function collect() {
  const files = DIRS.flatMap(jsFiles);
  return files.map(file => ({
    file: path.relative(path.resolve(__dirname, '..'), file),
    strings: extractStrings(stripComments(fs.readFileSync(file, 'utf8')))
  }));
}

describe('UI-Texte', () => {
  it('keine fehlenden Umlaute in UI-Texten', () => {
    const fehler = [];
    for (const { file, strings } of collect()) {
      for (const { text, line } of strings) {
        for (const m of text.matchAll(UMLAUT_RE)) {
          const wort = m[0];
          if (WHITELIST.some(w => wort.toLowerCase() === w.toLowerCase())) continue;
          const i = Math.max(0, m.index - 20);
          fehler.push(`${file}:${line}: "${text.slice(i, m.index + wort.length + 20)}"`);
        }
      }
    }
    expect(fehler).toEqual([]);
  });

  it('keine Gedankenstriche in UI-Texten', () => {
    const fehler = [];
    for (const { file, strings } of collect()) {
      for (const { text, line } of strings) {
        if (/\s[–—]\s/.test(text)) fehler.push(`${file}:${line}: "${text.slice(0, 60)}"`);
      }
    }
    expect(fehler).toEqual([]);
  });
});
