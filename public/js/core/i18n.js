// GENERATED aus src/ — nicht hier editieren. Quelle: ../src/ (npm run sync)
// Mehrsprachigkeit (EN / DE): Store-Version standardmaessig Englisch, Friends-Version Deutsch.
// In Node/Tests standardmaessig Deutsch, bis setLang('en') aufgerufen wird.

const LANG_KEY = 'dartpro-lang';
let overrideLang = null;

export function getLang() {
  if (overrideLang === 'en' || overrideLang === 'de') return overrideLang;
  try {
    if (typeof localStorage !== 'undefined') {
      const saved = localStorage.getItem(LANG_KEY);
      if (saved === 'en' || saved === 'de') return saved;
    }
  } catch (e) { /* privat-modus */ }
  if (typeof window !== 'undefined' && window.DARTPRO_FLAVOR === 'store') {
    const nav = (typeof navigator !== 'undefined' && (navigator.language || (navigator.languages && navigator.languages[0]))) || '';
    return /^de\b/i.test(nav) ? 'de' : 'en';
  }
  return 'de';
}

export function setLang(lang) {
  if (lang === 'en' || lang === 'de') {
    overrideLang = lang;
    try { if (typeof localStorage !== 'undefined') localStorage.setItem(LANG_KEY, lang); } catch (e) {}
  } else {
    overrideLang = null;
    try { if (typeof localStorage !== 'undefined') localStorage.removeItem(LANG_KEY); } catch (e) {}
  }
}

export function isEn(lang) {
  return (lang || getLang()) === 'en';
}

export function L(de, en, lang) {
  return isEn(lang) ? en : de;
}

export function locale(lang) {
  return isEn(lang) ? 'en-US' : 'de-DE';
}

export function fmtDec(val, lang) {
  const s = String(val);
  return isEn(lang) ? s.replace(',', '.') : s.replace('.', ',');
}

export function fmtDateShort(iso, lang) {
  if (!iso) return '';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  if (isEn(lang)) return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  return d.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' });
}

export function fmtDateMed(iso, lang) {
  if (!iso) return '';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  return d.toLocaleDateString(locale(lang), { dateStyle: 'medium' });
}

export function fmtDateTime(iso, lang) {
  if (!iso) return '';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  return d.toLocaleString(locale(lang), { dateStyle: 'medium', timeStyle: 'short' });
}
