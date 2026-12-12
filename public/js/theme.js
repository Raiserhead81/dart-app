// DartPro Apple-Premium Light/Dark Theme (auto / dark / light).
// Eine Farbtabelle (Dark -> Light) fuer zwei Wege:
//  1) bin/gen-light.js erzeugt daraus css/light.css (alle CSS-Regeln, Praefix html.light)
//  2) im Hell-Modus uebersetzt ein Waechter Inline-Farben (style/fill/stroke) zur Laufzeit.

export const LIGHT_MAP = {
  // Hintergruende & Karten (Dark -> Light)
  '#101722': '#f5f7fa', '#0b1018': '#edf1f7', '#080c14': '#edf1f7',
  '#151f2e': '#edf1f7', '#162030': '#edf1f7', '#182334': '#f0f3f8',
  '#1b2635': '#ffffff', '#1e2a3b': '#ffffff', '#202d3f': '#f8fafc',
  '#223044': '#f0f3f8', '#26364c': '#e9eef5', '#293a52': '#e4eaf3',
  // Rahmen
  '#2b394b': '#e5e9f0', '#314156': '#dce2ec', '#36475d': '#d4dce7',
  '#3e516a': '#c8d2e0', '#445770': '#bcc8d8',
  // Text (Ueberschriften & Sekundaertext)
  '#f5f7fa': '#172033', '#eaf0f6': '#172033', '#dfe6ef': '#243047',
  '#d2dae6': '#2e3b52', '#c5cfdd': '#3f4d64', '#b5c0d0': '#526075',
  '#a5b0c0': '#687386', '#95a2b4': '#687386', '#8492a6': '#687386',
  '#748296': '#687386', '#677488': '#687386',
  // Energie-Akzent Gruen & Fehler-Rot
  '#39c995': '#159b70', '#2eb886': '#159b70', '#259e72': '#159b70',
  '#153b31': '#e3f5ee', '#1d4d40': '#d6efe5',
  '#ef5a6f': '#d1384b', '#e06677': '#d1384b', '#e88a8a': '#c93446',
  '#3a1d26': '#fdecef', '#6b2c3b': '#f4c6ce',
  // Fallback fuer evtl. Alt-Werte in SVGs/Inline-Styles
  '#0c1712': '#f5f7fa', '#070b09': '#edf1f7', '#0c0f0d': '#edf1f7',
  '#12211a': '#ffffff', '#15261d': '#f8fafc', '#1a2d22': '#f0f3f8', '#1d3226': '#ffffff',
  '#26402f': '#e5e9f0', '#33503d': '#dce2ec', '#3f5e49': '#d4dce7',
  '#f3ecdb': '#172033', '#e8dfc8': '#243047', '#d9d0bb': '#3f4d64', '#aab09f': '#687386', '#bdbfaa': '#687386', '#8a917f': '#687386'
};

// rgba-Werte mit eigener Zuordnung (r,g,b -> r,g,b), Alpha bleibt
const RGB_EXTRA = {
  '16,23,34': '245,247,250',
  '27,38,53': '255,255,255',
  '43,57,75': '229,233,240',
  '245,247,250': '23,32,51',
  '57,201,149': '21,155,112',
  '12,23,18': '245,247,250',
  '236,238,242': '23,32,51'
};

const hex2rgb = (h) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)).join(',');
const RGB_MAP = { ...RGB_EXTRA };
for (const [d, l] of Object.entries(LIGHT_MAP)) RGB_MAP[hex2rgb(d)] = hex2rgb(l);

// Primaerfarbe Gold nach Rolle im Light Mode:
// Flaeche & Rahmen = exakt #E5A900, Text auf #FFFFFF/#F5F7FA = #9E7300 (Kontrast >= 4.7:1).
const ACCENT = { text: '#9e7300', fill: '#e5a900', line: '#e5a900' };
const ACCENT_RGB = { text: '158,115,0', fill: '229,169,0', line: '229,169,0' };

export function roleOf(prop) {
  prop = String(prop).trim().toLowerCase();
  if (prop === 'color' || prop === '-webkit-text-fill-color' || prop === 'caret-color' || prop === 'text-decoration-color') return 'text';
  if (prop.startsWith('background')) return 'fill';
  return 'line';
}

export function lightDecl(prop, value) {
  const role = roleOf(prop);
  let v = lightColorBase(String(value))
    .replace(/#(?:ffc247|c9ab72|e2c78f)\b/gi, ACCENT[role])
    .replace(/(rgba?)\(\s*(?:255\s*,\s*194\s*,\s*71|201\s*,\s*171\s*,\s*114)\s*([,)])/g, (m, fn, end) => `${fn}(${ACCENT_RGB[role]}${end}`);
  if (role === 'fill') v = v.replace(/var\(--accent\)/g, ACCENT.fill);
  else if (role === 'line') v = v.replace(/var\(--accent\)/g, ACCENT.line);
  return v;
}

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
    .replace(/#[0-9a-fA-F]{6}\b/g, (m) => LIGHT_MAP[m.toLowerCase()] || (/^#(?:ffc247|c9ab72)$/i.test(m) ? ACCENT.line : m))
    .replace(/(rgba?)\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*([,)])/g, (m, fn, r, g, b, end) => {
      const t = RGB_MAP[`${r},${g},${b}`];
      return t ? `${fn}(${t}${end}` : m;
    });
}

/* ---------- Laufzeit (nur im Browser) ---------- */
const KEY = 'dartpro-theme';

export function getTheme() {
  if (typeof localStorage === 'undefined') return 'auto';
  const v = localStorage.getItem(KEY);
  return v === 'light' || v === 'dark' || v === 'auto' ? v : 'auto';
}

export function resolveTheme(pref = getTheme()) {
  if (pref === 'light' || pref === 'dark') return pref;
  try {
    if (typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches) return 'light';
  } catch (e) {}
  return 'dark';
}

let observer = null;
let mediaBound = false;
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

export function applyTheme(t = getTheme()) {
  const eff = resolveTheme(t);
  const light = eff === 'light';
  document.documentElement.classList.toggle('light', light);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', light ? '#F5F7FA' : '#101722');
  try { window.DartProNative && window.DartProNative.setTheme && window.DartProNative.setTheme(eff); } catch (e) {}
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
  if (!mediaBound && typeof window !== 'undefined' && window.matchMedia) {
    mediaBound = true;
    const mq = window.matchMedia('(prefers-color-scheme: light)');
    const onChange = () => {
      if (getTheme() !== 'auto') return;
      const next = resolveTheme('auto');
      if (next === 'dark' && observer) { location.reload(); return; }
      applyTheme('auto');
    };
    if (mq.addEventListener) mq.addEventListener('change', onChange);
    else if (mq.addListener) mq.addListener(onChange);
  }
}

export function setTheme(t) {
  const clean = (t === 'light' || t === 'dark' || t === 'auto') ? t : 'auto';
  localStorage.setItem(KEY, clean);
  if (resolveTheme(clean) === 'dark' && observer) { location.reload(); return; }
  applyTheme(clean);
}

export const toggleTheme = () => setTheme(resolveTheme() === 'light' ? 'dark' : 'light');
