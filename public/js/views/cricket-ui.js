// Cricket-Tabelle (Marks/Scores) im pc-row-Stil.

import { CRICKET_NUMBERS } from '/js/core/cricket.js';
import { el } from '/js/util.js';
import { L } from '/js/core/i18n.js';

const label = n => n === 25 ? 'Bull' : String(n);

// Markierung: 0 = leerer Punkt, 1 = '/', 2 = 'X', 3+ = 'X' gefuellt (Gold).
function markCell(m, dim) {
  const cls = 'ck-mark' + (m >= 3 ? ' full' : m > 0 ? ' open' : ' none') + (dim ? ' dim' : '');
  return el('div', { class: cls }, el('span', { class: 'ckm' }, m >= 2 ? 'X' : m === 1 ? '/' : '·'));
}

export function cricketMarksTable(st) {
  const crowd = st.players.length >= 4 ? ' crowd' : '';
  const head = el('tr', { class: 'ck-head' },
    el('th', { class: 'ck-corner' }, ''),
    ...st.players.map((p, i) =>
      el('th', { class: 'ck-name' + (st.current === i ? ' on' : '') }, p.name.toUpperCase()))
  );
  const rows = CRICKET_NUMBERS.map(n => {
    const closedAll = st.players.every((_, j) => st.marks[j][n] >= 3);
    return el('tr', { class: 'ck-row' },
      el('td', { class: 'ck-num' + (closedAll ? ' dim' : '') }, label(n)),
      ...st.players.map((p, i) => el('td', { class: 'ck-col' + (st.current === i ? ' act' : '') }, markCell(st.marks[i][n], closedAll)))
    );
  });
  const scoreRow = el('tr', { class: 'ck-row ck-score' },
    el('td', { class: 'ck-num' }, L('Punkte', 'Points')),
    ...st.players.map((p, i) =>
      el('td', { class: 'ck-col' + (st.current === i ? ' act' : '') }, el('div', { class: 'ck-pts num' + (st.current === i ? ' on' : '') }, String(st.points[i]))))
  );
  return el('div', { class: 'ck-table' + crowd },
    el('table', { class: 'ck-tbl' }, el('thead', {}, head), el('tbody', {}, ...rows, scoreRow))
  );
}
