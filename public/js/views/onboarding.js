import { el, icon } from '/js/util.js';
import { isStore } from '/js/store.js';

const SLIDES = [
  {
    titel: 'Punkte tippen',
    text: 'Zahl antippen, fertig. DOUBLE und TRIPLE gelten für genau einen Wurf, danach wieder Single.',
    mock: () => el('div', { class: 'ob-pad' },
      ...['20', '19', 'T18', '5', '0'].map(t => el('div', { class: 'ob-key' }, t)),
      el('div', { class: 'ob-key on' }, 'DOUBLE'),
      el('div', { class: 'ob-key on' }, 'T19'))
  },
  {
    titel: 'Treffer und Zahlen',
    text: 'Nach jedem Wurf siehst du Trefferbild und Zahlen im Spiel. Der Kreis zeigt deinen Rest.',
    mock: () => el('div', { class: 'ob-stat' },
      ...['20', 'T19', '5'].map(t => el('span', { class: 'ob-b' }, t)),
      el('div', { class: 'ob-rest' }, '221'),
      el('span', { class: 'kicker' }, 'REST'))
  },
  {
    titel: 'Freunde und Online',
    text: 'Spiele gegen Freunde, live oder aufgeteilt. Netzwerk-Tab öffnen und Match starten.',
    mock: () => el('div', { class: 'ob-stat' },
      el('span', { class: 'ob-friend' }, icon('i-users'), 'Alex'),
      el('span', { class: 'ob-friend' }, icon('i-fire'), 'Livematch'))
  }
];

export function showOnboarding() {
  if (document.getElementById('onboarding')) return; // Doppelaufbau-Guard (Boot rendert Home 2x)
  let idx = 0;
  let x0 = null;

  const dots = el('div', { class: 'ob-dots' });
  const label = el('span', { class: 'ob-steplabel' });
  const titel = el('h2', { class: 'ob-titel' });
  const text = el('p', { class: 'ob-text' });
  const mockWrap = el('div', { class: 'ob-mock' });
  const next = el('button', { class: 'ob-next', type: 'button' });
  const skip = el('button', { class: 'ob-skip', type: 'button' }, 'Überspringen');

  const finish = () => { localStorage.setItem('dartpro-onboarded', '1'); overlay.remove(); };

  function render() {
    dots.innerHTML = '';
    for (let i = 0; i < 3; i++) dots.append(el('span', { class: 'ob-dot' + (i === idx ? ' on' : '') }));
    label.textContent = 'SCHRITT ' + (idx + 1) + '/3';
    const s = SLIDES.filter(sl => !isStore() || sl.titel !== 'Freunde und Online')[idx];
    titel.textContent = s.titel;
    text.textContent = s.text;
    mockWrap.innerHTML = '';
    mockWrap.append(s.mock());
    next.textContent = idx === 2 ? "LOS GEHT'S" : 'WEITER';
  }

  next.onclick = () => { idx === 2 ? finish() : (idx++, render()); };
  skip.onclick = finish;

  const card = el('div', { class: 'ob-card' },
    el('div', { class: 'ob-steps' }, dots, label),
    titel, text, mockWrap, next, skip);

  card.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; }, { passive: true });
  card.addEventListener('touchend', e => {
    if (x0 === null) return;
    const dx = e.changedTouches[0].clientX - x0;
    x0 = null;
    if (dx > 60 && idx < 2) { idx++; render(); }
    else if (dx < -60 && idx > 0) { idx--; render(); }
  }, { passive: true });

  const overlay = el('div', { id: 'onboarding' }, card);
  document.body.append(overlay);
  render();
}
