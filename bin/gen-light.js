#!/usr/bin/env node
// Erzeugt public/css/light.css aus public/css/app.css:
// jede Regel mit Farbwerten aus LIGHT_MAP wird mit Praefix html.light und hellen Farben wiederholt.
import { readFileSync, writeFileSync } from 'node:fs';
import { lightDecl } from '../public/js/theme.js';

const src = readFileSync(new URL('../public/css/app.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

function splitTop(str, sep) { // trennt nur ausserhalb von Klammern
  const out = []; let depth = 0, cur = '';
  for (const ch of str) {
    if (ch === '(') depth++; else if (ch === ')') depth--;
    if (ch === sep && depth === 0) { out.push(cur); cur = ''; } else cur += ch;
  }
  if (cur.trim()) out.push(cur);
  return out;
}
function prefix(sel) {
  return splitTop(sel, ',').map(s => {
    s = s.trim();
    if (s === ':root' || s === 'html') return 'html.light';
    if (/^html[\s.:\[]/.test(s)) return s.replace(/^html/, 'html.light');
    return ':where(html.light) ' + s;
  }).join(',');
}
function convertDecls(body) {
  return splitTop(body, ';').map(d => d.trim()).filter(Boolean)
    .map(d => {
      const i = d.indexOf(':'); if (i < 0) return null;
      const prop = d.slice(0, i).trim();
      // Variablen: --accent ist im Hell-Modus die SCHRIFT-Variante, --accent-ink bleibt dunkel
      const l = prop.startsWith('--') ? d.slice(0, i) + ':' + lightDecl(prop === '--accent' ? 'color' : 'background', d.slice(i + 1))
                                      : d.slice(0, i) + ':' + lightDecl(prop, d.slice(i + 1));
      return l !== d ? l : null;
    }).filter(Boolean);
}
// Blockparser mit Verschachtelung (@media/@supports)
function walk(css) {
  let out = '', i = 0;
  while (i < css.length) {
    const open = css.indexOf('{', i);
    if (open < 0) break;
    const head = css.slice(i, open).trim();
    let depth = 1, j = open + 1;
    while (j < css.length && depth) { if (css[j] === '{') depth++; else if (css[j] === '}') depth--; j++; }
    const body = css.slice(open + 1, j - 1);
    if (/^@(media|supports)/.test(head)) {
      const inner = walk(body);
      if (inner.trim()) out += `${head}{\n${inner}}\n`;
    } else if (!head.startsWith('@')) {
      const decls = convertDecls(body);
      if (decls.length) out += `${prefix(head)}{${decls.join(';')}}\n`;
    }
    i = j;
  }
  return out;
}
const css = '/* AUTOMATISCH ERZEUGT von bin/gen-light.js aus app.css. Nicht von Hand aendern. */\n'
  + 'html.light{color-scheme:light}\n' + walk(src)
  + readFileSync(new URL('../public/css/light-extra.css', import.meta.url), 'utf8');
writeFileSync(new URL('../public/css/light.css', import.meta.url), css);
console.log('light.css:', css.split('\n').length, 'Zeilen');
