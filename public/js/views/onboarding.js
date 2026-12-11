import { el, icon } from '/js/util.js';
import { isStore } from '/js/store.js';
import { L } from '/js/core/i18n.js';

function getSlides() {
  const all = [
    {
      id: 'pad',
      titel: L('Punkte tippen', 'Tap your score'),
      text: L(
        'Zahl antippen, fertig. DOUBLE und TRIPLE gelten für genau einen Wurf, danach wieder Single.',
        'Tap a number, done. DOUBLE and TRIPLE apply to one dart only, then reset to Single.'
      ),
      mock: () => el('div', { class: 'ob-pad' },
        ...['20', '19', 'T18', '5', '0'].map(t => el('div', { class: 'ob-key' }, t)),
        el('div', { class: 'ob-key on' }, 'DOUBLE'),
        el('div', { class: 'ob-key on' }, 'T19'))
    },
    {
      id: 'stats',
      titel: L('Treffer und Zahlen', 'Hits & Numbers'),
      text: L(
        'Nach jedem Wurf siehst du Trefferbild und Zahlen im Spiel. Der Kreis zeigt deinen Rest.',
        'See your hit map and live stats after every dart. The ring shows your remaining score.'
      ),
      mock: () => el('div', { class: 'ob-stat' },
        ...['20', 'T19', '5'].map(t => el('span', { class: 'ob-b' }, t)),
        el('div', { class: 'ob-rest' }, '221'),
        el('span', { class: 'kicker' }, L('REST', 'LEFT')))
    },
    {
      id: 'online',
      titel: L('Freunde und Online', 'Friends & Online'),
      text: L(
        'Spiele gegen Freunde, live oder aufgeteilt. Netzwerk-Tab öffnen und Match starten.',
        'Play against friends live or turn by turn. Open the Online tab to start a match.'
      ),
      mock: () => el('div', { class: 'ob-stat' },
        el('span', { class: 'ob-friend' }, icon('i-users'), 'Alex'),
        el('span', { class: 'ob-friend' }, icon('i-fire'), L('Livematch', 'Live Match')))
    }
  ];
  return isStore() ? all.filter(s => s.id !== 'online') : all;
}

export function showOnboarding() {
  if (document.getElementById('onboarding')) return; // Doppelaufbau-Guard (Boot rendert Home 2x)
  const slides = getSlides();
  const total = slides.length;
  let idx = 0;
  let x0 = null;

  const dots = el('div', { class: 'ob-dots' });
  const label = el('span', { class: 'ob-steplabel' });
  const titel = el('h2', { class: 'ob-titel' });
  const text = el('p', { class: 'ob-text' });
  const mockWrap = el('div', { class: 'ob-mock' });
  const next = el('button', { class: 'ob-next', type: 'button' });
  const skip = el('button', { class: 'ob-skip', type: 'button' }, L('Überspringen', 'Skip'));

  const finish = () => { localStorage.setItem('dartpro-onboarded', '1'); overlay.remove(); };

  function render() {
    dots.innerHTML = '';
    for (let i = 0; i < total; i++) dots.append(el('span', { class: 'ob-dot' + (i === idx ? ' on' : '') }));
    label.textContent = L('SCHRITT ', 'STEP ') + (idx + 1) + '/' + total;
    const s = slides[idx];
    titel.textContent = s.titel;
    text.textContent = s.text;
    mockWrap.innerHTML = '';
    mockWrap.append(s.mock());
    next.textContent = idx === total - 1 ? L("LOS GEHT'S", "LET'S PLAY") : L('WEITER', 'NEXT');
  }

  next.onclick = () => { idx === total - 1 ? finish() : (idx++, render()); };
  skip.onclick = finish;

  const card = el('div', { class: 'ob-card' },
    el('div', { class: 'ob-steps' }, dots, label),
    titel, text, mockWrap, next, skip);

  card.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; }, { passive: true });
  card.addEventListener('touchend', e => {
    if (x0 === null) return;
    const dx = e.changedTouches[0].clientX - x0;
    x0 = null;
    if (dx > 60 && idx < total - 1) { idx++; render(); }
    else if (dx < -60 && idx > 0) { idx--; render(); }
  }, { passive: true });

  const overlay = el('div', { id: 'onboarding' }, card);
  document.body.append(overlay);
  render();
}
