// DartPro Darstellung: NUR DUNKEL (KAY 13.12.2026: Hell-Modus entfernt).
// Gespielt wird am Board, meist in Keller, Kneipe oder abends. Navy + Gold ist der Charakter der App.
// Die Funktionen bleiben, damit alte Aufrufe und gespeicherte Einstellungen nichts kaputt machen.
const BG = '#101722';

export function getTheme() { return 'dark'; }
export function resolveTheme() { return 'dark'; }

export function applyTheme() {
  if (typeof document === 'undefined') return;
  document.documentElement.classList.remove('light');
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', BG);
  try { localStorage.removeItem('dartpro-theme'); } catch (e) { /* egal */ }
  // Native Huelle (Statusleiste/Navigationsleiste) immer dunkel faerben
  try { window.DartProNative && window.DartProNative.setTheme && window.DartProNative.setTheme('dark'); } catch (e) { /* egal */ }
}

export function setTheme() { applyTheme(); }
export const toggleTheme = () => applyTheme();
