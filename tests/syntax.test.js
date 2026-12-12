import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { parseAst } from 'rollup/parseAst';

// Waechter: jede im Browser geladene JS-Datei muss parsebar sein. Ein Syntaxfehler
// legt die komplette App lahm (12.12.: eine Klammer zu viel in play.js, beide Apps blanc).

function jsFiles(dir) {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? jsFiles(p) : (p.endsWith('.js') ? [p] : []);
  });
}

describe('Syntax aller Browser-Module', () => {
  const files = jsFiles('public/js');
  it('findet ueberhaupt Dateien', () => expect(files.length).toBeGreaterThan(20));
  for (const f of files) {
    it(f, () => {
      expect(() => parseAst(readFileSync(f, 'utf8'), f)).not.toThrow();
    });
  }
});
