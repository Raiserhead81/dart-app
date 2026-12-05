// DartPro Hell/Dunkel-Modus.
// Eine Farbtabelle (dunkel -> hell) fuer zwei Wege:
//  1) bin/gen-light.js erzeugt daraus css/light.css (alle CSS-Regeln, Praefix html.light)
//  2) im Hell-Modus uebersetzt ein Waechter Inline-Farben (style/fill/stroke) zur Laufzeit
// Kays Farbwelt bleibt: Gruen-Gold-Creme, hell = Creme-Grund mit dunkelgruener Schrift.

export const LIGHT_MAP = {
  // Gruende / Flaechen
  '#0c1712': '#f4efe2', '#070b09': '#efe8d8', '#0c0f0d': '#efe8d8', '#15181a': '#efe8d8',
  '#12211a': '#fffaf0', '#15261d': '#fbf5e8', '#1a2d22': '#eee5d1', '#1d3226': '#fffdf7',
  '#0d3320': '#d9ecdc', '#2a5a38': '#d9ecdc', '#4a2020': '#f6dcdc',
  // Linien
  '#26402f': '#ddd1b5', '#2f4034': '#d3c6a8', '#33503d': '#cdbf9f', '#3f5e49': '#b8a885',
  '#3d4a42': '#c9bc9c', '#2c3a44': '#cfc3a5',
  // Schrift
  '#f3ecdb': '#15271d', '#e8dfc8': '#22332a', '#e6dfcc': '#22332a', '#eaf0ea': '#15271d',
  '#d9d0bb': '#2d3c32', '#d5dae1': '#2d3c32', '#dfe3ea': '#2d3c32', '#cdd2da': '#3a483f',
  '#bfc5ce': '#46544a', '#a7aeb9': '#56634f', '#aab09f': '#5c6858', '#bdbfaa': '#52604f',
  '#8a917f': '#5f6857', '#8fa096': '#66735f', '#7a8574': '#5f6857', '#6f7a69': '#5f6857',
  '#5b6a61': '#5f6857', '#5b6270': '#5f6857', '#8a919e': '#5f6857',
  // Akzent Champagner -> dunkleres Messing (Kontrast auf Creme)
  '#5c5038': '#d6c49c', '#f4b4b4': '#a83232',
  // Signalfarben auf hell abdunkeln
  '#5ec97e': '#23874a', '#46c47a': '#23874a', '#e88a8a': '#a83232', '#e06677': '#b0303f', '#e2667a': '#b0303f'
};

// rgba-Werte mit eigener Zuordnung (r,g,b -> r,g,b), Alpha bleibt
const RGB_EXTRA = {
  '10,11,14': '244,239,226', '7,11,9': '244,239,226', '12,23,18': '244,239,226',
  '236,238,242': '21,39,29', '34,38,47': '221,209,181'
};

const hex2rgb = (h) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)).join(',');
const RGB_MAP = { ...RGB_EXTRA };
for (const [d, l] of Object.entries(LIGHT_MAP)) RGB_MAP[hex2rgb(d)] = hex2rgb(l);

// Akzent nach Rolle: Schrift = dunkles Messing (Kontrast >= 4.5 auf Creme),
// Flaeche = Champagner wie im Dunkelmodus (mit dunkler Schrift), Linien/Ringe = Messing.
const ACCENT = { text: '#85621f', fill: '#c9ab72', line: '#a37d36' };
const ACCENT_RGB = { text: '133,98,31', fill: '201,171,114', line: '163,125,54' };
export function roleOf(prop) {
  prop = String(prop).trim().toLowerCase();
  if (prop === 'color' || prop === '-webkit-text-fill-color' || prop === 'caret-color' || prop === 'text-decoration-color') return 'text';
  if (prop.startsWith('background')) return 'fill';
  return 'line';
}
// Eine Deklaration (Eigenschaft + Wert) hell machen
export function lightDecl(prop, value) {
  const role = roleOf(prop);
  let v = lightColorBase(String(value))
    .replace(/#c9ab72\b/gi, ACCENT[role])
    .replace(/(rgba?)\(\s*201\s*,\s*171\s*,\s*114\s*([,)])/g, (m, fn, end) => `${fn}(${ACCENT_RGB[role]}${end}`);
  if (role === 'fill') v = v.replace(/var\(--accent\)/g, ACCENT.fill);
  else if (role === 'line') v = v.replace(/var\(--accent\)/g, ACCENT.line);
  return v;
}
// ganzer style-Attribut-String
export function lightStyle(style) {
  return String(style).split(';').map(d => {
    const i = d.indexOf(':'); if (i < 0) return d;
    return d.slice(0, i) + ':' + lightDecl(d.slice(0, i), d.slice(i + 1));
  }).join(';');
}

function lightColorBase(str) {
  return String(str)
    .replace(/#[0-9a-fA-F]{6}\b/g, (m) => LIGHT_MAP[m.toLowerCase()] || m)
    .replace(/(rgba?)\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*([,)])/g, (m, fn, r, g, b, end) => {
      const t = RGB_MAP[`${r},${g},${b}`];
      return t ? `${fn}(${t}${end}` : m;
    });
}

export function lightColor(str) {
  return String(str)
    .replace(/#[0-9a-fA-F]{6}\b/g, (m) => LIGHT_MAP[m.toLowerCase()] || (m.toLowerCase() === '#c9ab72' ? ACCENT.line : m))
    .replace(/(rgba?)\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*([,)])/g, (m, fn, r, g, b, end) => {
      const t = RGB_MAP[`${r},${g},${b}`];
      return t ? `${fn}(${t}${end}` : m;
    });
}

/* ---------- Laufzeit (nur im Browser) ---------- */
const KEY = 'dartpro-theme';
export const getTheme = () => (typeof localStorage !== 'undefined' && localStorage.getItem(KEY)) || 'dark';

let observer = null;
const ATTRS = ['style', 'fill', 'stroke', 'stop-color'];
function mapNode(n) {
  if (n.nodeType !== 1) return;
  for (const a of ATTRS) {
    const v = n.getAttribute(a);
    if (v && /#|rgb|--accent/.test(v)) {
      const w = a === 'style' ? lightStyle(v) : lightDecl(a === 'stop-color' ? 'line' : (n.tagName === 'text' ? 'color' : a), v);
      if (w !== v) n.setAttribute(a, w);
    }
  }
}
function mapTree(root) {
  mapNode(root);
  root.querySelectorAll && root.querySelectorAll('[style],[fill],[stroke],[stop-color]').forEach(mapNode);
}

export function applyTheme(t) {
  const light = t === 'light';
  document.documentElement.classList.toggle('light', light);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', light ? '#f4efe2' : '#0c1712');
  try { window.DartProNative && window.DartProNative.setTheme && window.DartProNative.setTheme(light ? 'light' : 'dark'); } catch (e) {}
  if (light && !observer && document.body) {
    mapTree(document.body);
    observer = new MutationObserver((list) => {
      for (const m of list) {
        if (m.type === 'attributes') mapNode(m.target);
        else m.addedNodes.forEach(mapTree);
      }
    });
    observer.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ATTRS });
  }
}

export function setTheme(t) {
  localStorage.setItem(KEY, t);
  // Zurueck auf dunkel: Inline-Farben wurden umgeschrieben -> sauber neu laden
  if (t === 'dark' && observer) { location.reload(); return; }
  applyTheme(t);
}
export const toggleTheme = () => setTheme(getTheme() === 'light' ? 'dark' : 'light');
