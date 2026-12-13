// Training: Wochenplan (aus Schwaechen), echte Benchmarks, 6 Drills mit Regelwerk,
// Technik-Grundlagen (6 Kapitel mit Line-Art), Start der Drills.

import { applyBogeyAnswer, newTraining, applyTrainingDart, trainingSummary, TRAINING_TYPES, trainingLabel, trainingTargetCodes } from '/js/core/training.js';
import { checkoutTableFull } from '/js/core/checkout.js';
import { addGame } from '/js/core/storage.js';
import { buildBoard } from '/js/board.js';
import { el, icon, uid, toast, fmt } from '/js/util.js';
import { clearQueue } from '/js/caller-voice.js';
import { store, rerender } from '/js/app.js';
import { autoSync } from '/js/sync.js';
import { makeThrow } from '/js/core/segments.js';
import { computePlayerStats } from '/js/core/stats.js';
import { analysePlayer } from '/js/core/analysis.js';
import { avgToLevel, checkoutToLevel, doublesToLevel, t20ToLevel, first9Verdict, buildWeeklyPlan, fortniteLine } from '/js/core/benchmarks.js';
import { weeklyTrend } from '/js/core/weeks.js';
import { L } from '/js/core/i18n.js';

function getDescriptions() {
  return {
    atc: {
      rules: L(
        'Alle Felder von 1 bis 20 und Bull, in Reihenfolge. Jeder Treffer schaltet weiter. Gezählt werden die Darts: unter 60 komplett ist solide, unter 45 stark.',
        'All numbers from 1 to 20 plus Bull, in order. Every hit advances. Total darts count: under 60 is solid, under 45 is strong.'
      ),
      trains: L('Grundgenauigkeit und Wurfroutine', 'Core accuracy and throwing rhythm'),
      goal: L('unter 60 Darts komplett', 'under 60 darts total')
    },
    doublesAtc: {
      rules: L(
        'ATC nur auf Doubles: D1 bis D20, dann Bull. Harte Variante: je Feld max. 3 Versuche.',
        'Around the Clock on doubles only: D1 to D20, then Bull. Hard mode: max 3 darts per target.'
      ),
      trains: L('Doppel-Trefferquote unter Druck', 'Double hit rate under pressure'),
      goal: L('unter 80 Darts komplett', 'under 80 darts total')
    },
    shanghai: {
      rules: L(
        'Runden 1 bis 7, je 3 Darts auf die Runden-Zahl. Single zählt 1, Doppel 2, Triple 3 Punkte. S+D+T derselben Zahl in einer Runde = Shanghai = sofortiger Gesamtsieg. Maximal 63 Punkte.',
        'Rounds 1 to 7, 3 darts per round on the round number. Single = 1, Double = 2, Treble = 3 points. Single + Double + Treble of the same number in one visit = Shanghai = instant win. Max 63 points.'
      ),
      trains: L('Zielfelder 1-7 gezielt treffen', 'Targeted accuracy on numbers 1–7'),
      goal: L('über 35 Punkte', 'over 35 points')
    },
    bob27: {
      rules: L(
        'Start bei 27 Punkten. Je Runde 3 Darts auf D1 bis D20, dann Bull. Jeder Treffer bringt das Doppel (2 x Wert), alle 3 daneben kosten den doppelten Wert. Ende bei 0 oder nach 21 Runden.',
        'Start on 27 points. Each round throw 3 darts at D1 through D20, then Bull. Each hit adds the double value; missing all 3 subtracts it. Ends at 0 or after 21 rounds.'
      ),
      trains: L('Doubles unter Punktdruck', 'Doubles under scoring pressure'),
      goal: L('Score 50+ gut, 100+ Weltklasse', '50+ solid, 100+ world class')
    },
    t20: {
      rules: L(
        '25 Darts auf Triple 20. Nur T20 zählt als Hit, andere 20er zählen Punkte aber keinen Hit.',
        '25 darts at Treble 20. Only T20 counts as a hit; single/double 20s add score but not hits.'
      ),
      trains: L('Scoring-Power auf das wichtigste Feld', 'Heavy scoring on the key bed'),
      goal: L('8/25 solide, 12/25 stark, 15/25 Turnier', '8/25 solid, 12/25 strong, 15/25 tournament')
    },
    checkout: {
      rules: L(
        '14 klassische Reste (32 bis 170). Die Route wird angezeigt, wirf sie Darts für Darts nach. Falsches Segment zählt als Fehler.',
        '14 classic finishes (32 to 170). Follow the suggested route dart by dart. Wrong segments count as misses.'
      ),
      trains: L('Checkout-Routen aus dem Kopf, sauber ausspielen', 'Memorizing and executing checkout routes'),
      goal: L('10/14 Reste, max. 20 Fehler', '10/14 checkouts, max 20 misses')
    },
    bogey: {
      rules: L(
        '12 Reste: In 3 Darts finishbar oder Bogey? Tippe Ja oder Nein, die Auflösung zeigt die Route.',
        '12 remaining scores: finishable in 3 darts or a bogey number? Tap Yes or No, the reveal shows the route.'
      ),
      trains: L('Checkout-Wissen, Bogey-Numbers im Kopf', 'Checkout math and knowing bogey numbers'),
      goal: L('10/12 richtig', '10/12 correct')
    }
  };
}

function getTechnik() {
  return [
    {
      t: L('Stand', 'Stance'), svg: 'stand',
      text: L(
        'An die Oche, rechtes Bein vorn (Rechtshänder), Körper leicht seitlich gedreht, Gewicht auf dem vorderen Fuß. Fuß stabil, hinter der Linie bleiben.',
        'At the oche, lead foot forward (right foot for right-handers), body slightly angled, weight on the front foot. Keep your stance planted behind the line.'
      ),
      check: L('Selbst-Test: Wackelst du nach dem Wurf? Dann Gewicht nach vorn verlagern.', 'Self-check: Swaying after release? Shift more weight to your front foot.'),
      wrong: L('Fehler: Zurücklehnen, Schwanken, Füße parallel.', 'Common mistakes: Leaning back, swaying, feet squared parallel.')
    },
    {
      t: L('Griff', 'Grip'), svg: 'grip',
      text: L(
        '3 bis 4 Finger halten den Dart ruhig, Spitze zeigt leicht nach oben. Griffpunkt so, dass der Dart beim Loslassen gerade fliegt.',
        'Hold the dart gently with 3 to 4 fingers, tip pointing slightly upward. Grip near the balance point so the dart flies cleanly on release.'
      ),
      check: L('Selbst-Test: Rutscht der Dart beim Schwung? Dann Grifffläche wechseln.', 'Self-check: Dart slipping on pullback? Adjust finger placement.'),
      wrong: L('Fehler: Todesgriff, verkrampte Finger killen den Wurf.', 'Common mistakes: Death grip, tense fingers ruin release.')
    },
    {
      t: L('Arm & Wurf', 'Arm & Throw'), svg: 'arm',
      text: L(
        'Oberarm bleibt still, Ellenbogen ca. 90°. Der Wurf kommt aus Unterarm und Handgelenk, mit sauberem Nachführen: Die Hand zeigt nach dem Loslassen aufs Target.',
        'Keep your upper arm still with your elbow near 90°. Power comes from forearm and wrist with a full follow-through pointing straight at the target.'
      ),
      check: L('Selbst-Test: Zeigt deine Hand nach dem Wurf noch Richtung Board?', 'Self-check: Is your hand still pointing at the board after release?'),
      wrong: L('Fehler: Ganzer Arm wirft, Nachführen wird abgerissen.', 'Common mistakes: Throwing with the whole shoulder, cutting off follow-through.')
    },
    {
      t: L('Blick & Routine', 'Aim & Routine'), svg: 'aim',
      text: L(
        'Beide Augen offen, Kopf still, Ziel fixieren VOR dem Wurf. Gleiche kleine Routine jeden Dart: Position → Atmen → Ziel → Wurf.',
        'Keep both eyes open and your head still. Lock onto the target before pulling back. Repeat the same short routine on every dart: Set → Breathe → Focus → Throw.'
      ),
      check: L('Selbst-Test: Ziehst du den Kopf mit? Dann Routine verlangsamen.', 'Self-check: Head moving with the throw? Slow down your pre-shot routine.'),
      wrong: L('Fehler: Kopf mitbewegen, Zielen erst nach Wurfbeginn.', 'Common mistakes: Moving your head, aiming mid-throw.')
    },
    {
      t: L('Häufige Fehler', 'Common Mistakes'), svg: null,
      list: L(
        [
          'Schwanken/Lehnen, Gewicht auf Vorderfuß',
          'Todesgriff, Dart ruhig halten, nicht verkrampt',
          'Ganzer Arm wirft, Oberarm still, Unterarm arbeitet',
          'Kein Follow-through, Hand zeigt aufs Target',
          'Kopf zieht mit, Kopf still, beide Augen offen',
          'Jeder Dart neue Routine, gleiche Routine 100x'
        ],
        [
          'Swaying/leaning: keep weight steady on the front foot',
          'Death grip: hold the dart relaxed, never clenched',
          'Using the whole arm: upper arm stays still, forearm drives',
          'No follow-through: let your hand finish toward the target',
          'Head dipping: keep head still, both eyes open',
          'Changing rhythm: repeat the exact same routine every dart'
        ]
      )
    },
    {
      t: L('5-Minuten-Aufwärmroutine', '5-Minute Warm-Up'), svg: 'warmup',
      text: L(
        'Vor jedem Training/Spiel: 30 Darts locker in die T20-Region, dann 10 Darts auf Doubles (D20, D16, D10), 3 Darts auf Bull. Danach erst zählen.',
        'Before every session or match: 30 relaxed darts around T20, then 10 darts at doubles (D20, D16, D10), and 3 at the Bull. Only start scoring afterward.'
      ),
      check: L('Merksatz: Erst lockern, dann messen.', 'Key rule: Loosen up first, measure second.'),
      wrong: L('Fehler: Kalt ins erste Leg.', 'Common mistake: Stepping into Leg 1 cold.')
    }
  ];
}

const SVG = {
  stand: '<circle cx="60" cy="22" r="9"/><path d="M60 31v26m0 0-12 28m12-28 8 28m-20-30h24m-4-2 22-12"/><line x1="14" y1="88" x2="106" y2="88"/><path d="M20 84v8M32 84v8"/>',
  grip: '<rect x="20" y="40" width="60" height="10" rx="5"/><path d="M80 45 106 38"/><circle cx="40" cy="45" r="6"/><circle cx="55" cy="45" r="6"/><circle cx="70" cy="45" r="6"/><path d="M36 33c4-6 14-6 18 0"/>',
  arm: '<circle cx="34" cy="22" r="9"/><path d="M34 31v20l16 10 34-6"/><path d="M50 61 84 55"/><circle cx="88" cy="53" r="4"/><path d="M34 51h16" stroke-dasharray="4 4"/>',
  aim: '<circle cx="45" cy="24" r="10"/><circle cx="41" cy="22" r="1.6" fill="currentColor"/><circle cx="49" cy="22" r="1.6" fill="currentColor"/><path d="M45 34v22m0 0-10 30m10-30 10 30"/><line x1="58" y1="30" x2="100" y2="30" stroke-dasharray="4 5"/><circle cx="100" cy="30" r="5"/>',
  warmup: '<circle cx="86" cy="30" r="14"/><circle cx="86" cy="30" r="6"/><path d="M10 84C30 60 60 44 82 34" stroke-dasharray="5 6"/><path d="M78 30l10 2-4 9"/><line x1="6" y1="90" x2="114" y2="90"/>'
};

function techSvg(name) {
  return `<svg viewBox="0 0 120 100" class="techsvg" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${SVG[name] || ''}</svg>`;
}

// Wochenplan-Session -> passender Drill im Trainingsspiel
const PLAN_DRILL = { doubles: 'doublesAtc', scoring: 't20', t20: 't20', checkout: 'checkout', first9: 'atc' };

export function renderTraining(view, arg) {
  const session = store.state.session;
  if (session && session.type === 'training') return renderTrainingGame(view);
  if (arg && TRAINING_TYPES[arg]) { startTraining(arg); return; }

  const player = store.state.activeProfile || L('Spieler 1', 'Player 1');
  const games = store.state.games;
  const stats = computePlayerStats(games, player);
  const analysis = analysePlayer(stats);
  const plan = buildWeeklyPlan(analysis);
  const trend = weeklyTrend(games, player, 3);
  const prev = trend[trend.length - 2]?.stats;
  const cur = trend[trend.length - 1]?.stats;
  const DESCRIPTIONS = getDescriptions();
  const TECHNIK = getTechnik();

  view.innerHTML = '';
  view.append(
    el('p', { class: 'kicker' }, 'Training'),
    el('h1', { class: 'display', style: 'margin:0 0 6px' }, L('Drills & Plan', 'Drills & Plan')),
    el('p', { class: 'muted', style: 'margin:0 0 14px' }, L(`für ${player}, jede Session 20 Minuten, jede Marke messbar`, `for ${player} · 20-minute sessions, every target measurable`))
  );

  // ----- Wochenplan -----
  const planPanel = el('div', { class: 'panel' },
    el('h2', {}, L('Dein Wochenplan', 'Your Weekly Plan'), el('span', { class: 'sub', style: 'margin-top:4px;display:block' }, L('3 × 20 Min. aus deinen Schwächen', '3 × 20 min tailored to your weak spots'))),
    el('div', { class: 'plan-grid' },
      ...plan.map(s => el('div', { class: 'plancard', style: `--pc:${['#ff7f2a', '#2dd4bf', '#f4f4f2'][s.day - 1]}` },
        el('div', { class: 'plancard-nr' }, L('Session ', 'Session ') + s.day),
        el('div', { class: 'plancard-title' }, s.title),
        el('ul', { class: 'planlist' }, ...s.plan.map(step => el('li', {}, step))),
        el('div', { class: 'planpass' }, L('Geschafft: ', 'Target: ') + s.pass),
        el('div', { class: 'planworld muted' }, L('Weltklasse: ', 'World class: ') + s.world),
        PLAN_DRILL[s.key] ? el('button', { class: 'btn wide planstart' + (s.day === 1 ? ' primary' : ''), type: 'button', onclick: () => startTraining(PLAN_DRILL[s.key]) },
          icon('i-bolt'), el('span', { class: 'plan-start-l' }, L('Starten', 'Start'), el('small', {}, trainingLabel(PLAN_DRILL[s.key])))) : ''
      ))
    )
  );
  if (prev && cur) {
    planPanel.append(el('div', { class: 'mt small' },
      el('div', {}, fortniteLine(prev.doubles.pct, cur.doubles.pct, L('Doppel-Quote', 'Doubles'))),
      el('div', {}, fortniteLine(prev.checkout.pct, cur.checkout.pct, L('Checkout-Quote', 'Checkout')))
    ));
  }
  view.append(planPanel);

  // ----- Benchmarks -----
  const avgLvl = avgToLevel(stats.avg3);
  const coLvl = checkoutToLevel(stats.checkout.pct);
  const dbLvl = doublesToLevel(stats.doubles.pct);
  const t20Lvl = t20ToLevel(stats.t20.pct);
  const f9 = first9Verdict(stats.avg3, stats.first9);
  const benchRow = (label, value, lvl) => el('div', { class: 'benchrow' },
    el('span', { class: 'bench-label' }, label),
    el('span', { class: 'bench-value num' }, value),
    el('span', { class: 'bench-lvl' }, lvl.label + (lvl.next ? L(` → Ziel ${lvl.next}`, ` → Goal ${lvl.next}`) : '')),
    el('span', { class: 'bench-note muted' }, lvl.note || '')
  );
  view.append(el('div', { class: 'panel' },
    el('h2', {}, L('Wo stehst du?', 'Where You Stand'), el('span', { class: 'sub' }, L('echte Benchmarks, ehrlich eingeordnet', 'real benchmarks, honest assessment'))),
    benchRow(L('3-Dart-Avg', '3-Dart Avg'), stats.avg3 != null ? fmt(stats.avg3, 1) : '-', avgLvl),
    benchRow('First 9', stats.first9 != null ? fmt(stats.first9, 1) : '-', f9),
    benchRow(L('Doppel-%', 'Doubles %'), stats.doubles.pct != null ? stats.doubles.pct + '%' : '-', dbLvl),
    benchRow(L('Checkout-%', 'Checkout %'), stats.checkout.pct != null ? stats.checkout.pct + '%' : '-', coLvl),
    benchRow(L('T20-Quote', 'T20 Rate'), stats.t20.pct != null ? fmt(stats.t20.pct) + '%' : '-', t20Lvl),
    el('div', { class: 'small muted mt' }, L(
      `Skala Avg: <40 Anfänger · 40-60 Hobby · 60-80 sehr gut · 80+ Profi. Aktuell: ${avgLvl.label}${avgLvl.next ? ', nächstes Ziel Avg ' + avgLvl.next : ''}.`,
      `Avg scale: <40 Beginner · 40–60 Club · 60–80 Strong · 80+ Pro. Current: ${avgLvl.label}${avgLvl.next ? ', next goal Avg ' + avgLvl.next : ''}.`
    ))
  ));

  // ----- Drills -----
  view.append(el('h2', { class: 'display', style: 'margin:16px 0 10px' }, L('Die Drills', 'Drills')));
  const cards = Object.keys(TRAINING_TYPES).map(key => {
    const label = trainingLabel(key);
    const d = DESCRIPTIONS[key];
    return el('button', {
      class: 'listitem drill', style: 'text-align:left;cursor:pointer',
      onclick: () => startTraining(key)
    },
      el('div', { class: 'grow' },
        el('div', { class: 'title' }, label),
        el('div', { class: 'sub', style: 'margin:4px 0' }, d.rules),
        el('div', { class: 'small' }, el('strong', {}, L('Trainiert: ', 'Trains: ')), d.trains),
        el('div', { class: 'small', style: 'color:#f4f4f2;font-weight:700' }, L('Ziel: ', 'Goal: ') + d.goal)
      ),
      icon('i-bolt')
    );
  });
  view.append(el('div', { class: 'list' }, ...cards));

  // ----- Technik -----
  view.append(el('h2', { class: 'display', style: 'margin:20px 0 10px' }, L('Technik-Basics', 'Technique Basics')));
  const techGrid = el('div', { class: 'techgrid' });
  for (const chapter of TECHNIK) {
    techGrid.append(el('div', { class: 'panel tight techcard' + (chapter.svg ? '' : ' no-art') },
      chapter.svg ? el('div', { class: 'techsvg-wrap', html: techSvg(chapter.svg) }) : '',
      el('div', { class: 'grow' },
        el('div', { class: 'title' }, chapter.t),
        chapter.text ? el('p', { class: 'sub', style: 'margin:6px 0' }, chapter.text) : '',
        chapter.list ? el('ul', { class: 'planlist', style: 'margin:6px 0 6px 18px' }, ...chapter.list.map(x => el('li', {}, x))) : '',
        chapter.check ? el('div', { class: 'small', style: 'color:#34a372;font-weight:700' }, chapter.check) : '',
        chapter.wrong ? el('div', { class: 'small muted' }, chapter.wrong) : ''
      )
    ));
  }
  view.append(techGrid);
}

function startTraining(type) {
  const s = newTraining(type, { player: store.state.activeProfile || L('Spieler 1', 'Player 1') });
  store.state.session = { type: 'training', state: s, snapshots: [], date: new Date().toISOString() };
  store.save();
  window.__DARTPRO_SESSION_ACTIVE = true;
  rerender();
}

function renderTrainingGame(view) {
  const session = store.state.session;
  const s = session.state;
  const lbl = trainingLabel(s.type);
  view.innerHTML = '';
  view.className = 'view view-game';
  // KAY 13.12.: Kopf wie im Spiel: Beenden links, Zurueck rechts (statt Chips unter dem Board)
  const endBtn = el('button', { class: 'gbtn icon', title: L('Beenden', 'End'), 'aria-label': L('Training beenden', 'End training'), onclick: () => {
    if (s.throws.length && confirm(L('Training beenden und werten?', 'End training and save result?'))) finishTraining(session);
    else if (!s.throws.length) { store.state.session = null; store.save(); rerender(); }
  } }, icon('i-x'));
  const undoBtn = el('button', { class: 'gbtn icon', title: L('Zurück', 'Undo'), 'aria-label': L('Letzten Dart zurücknehmen', 'Undo last dart'), onclick: () => {
    const prev = session.snapshots.pop();
    if (!prev) return toast(L('Nichts zum Rückgängigmachen', 'Nothing to undo'));
    session.state = JSON.parse(prev);
    store.save(); rerender();
  } }, icon('i-backspace'));
  view.append(el('div', { class: 'gtop' }, endBtn, el('span', { class: 'glabel' }, L('TRAINING · ', 'TRAINING · ') + lbl.toUpperCase()), el('span', { class: 'spacer' }), undoBtn));

  let focus;
  if (s.type === 'atc' || s.type === 'doublesAtc') {
    focus = el('div', { class: 'kpi' }, el('div', { class: 'label' }, L('Aktuelles Ziel', 'Current Target')),
      el('div', { class: 'value' }, String(s.targets[s.idx] ?? L('Fertig', 'Done'))));
  } else if (s.type === 'shanghai') {
    focus = el('div', { class: 'kpi' }, el('div', { class: 'label' }, L(`Runde ${s.round}, Ziel ${s.round}`, `Round ${s.round}, Target ${s.round}`)),
      el('div', { class: 'value num' }, String(s.score)));
  } else if (s.type === 'bob27') {
    focus = el('div', { class: 'kpi' }, el('div', { class: 'label' }, L(`Doppel ${s.round <= 20 ? s.round : 'Bull'}`, `Double ${s.round <= 20 ? s.round : 'Bull'}`)),
      el('div', { class: 'value num' }, String(s.score)), el('div', { class: 'small muted' }, L('Treffer +2×Wert · Miss-Runde −2×Wert · Ziel 50+, Weltklasse 100+', 'Hit +2×value · Miss round −2×value · Goal 50+, world class 100+')));
  } else if (s.type === 't20') {
    focus = el('div', { class: 'kpi' }, el('div', { class: 'label' }, L('Triple 20', 'Treble 20')),
      el('div', { class: 'value num' }, `${s.hits}/25`), el('div', { class: 'small muted' }, L(`${s.score} Punkte · noch ${s.dartsLeft} Darts · 8/25 solide, 12/25 stark`, `${s.score} pts · ${s.dartsLeft} darts left · 8/25 solid, 12/25 strong`)));
  } else if (s.type === 'bogey') {
    const rest = s.fragen[s.idx];
    focus = el('div', { class: 'kpi', style: 'width:100%' },
      el('div', { class: 'label' }, s.last
        ? (s.last.richtig ? L('Richtig: ', 'Correct: ') + s.last.rest : L('Falsch: ', 'Wrong: ') + s.last.rest)
        : L('Frage ', 'Question ') + (s.idx + 1) + '/' + s.fragen.length),
      el('div', { class: 'value num', style: 'font-size:34px' }, String(rest)),
      s.last
        ? el('div', { class: 'small muted' }, (s.last.richtig ? L('Richtig, ', 'Correct, ') : L('Leider falsch, ', 'Not quite, ')) + (s.last.route || '') + ' · ' + s.score + L(' Punkte', ' pts'))
        : el('div', { class: 'small muted' }, L('Mit 3 Darts finishbar? Tippe unten.', 'Finishable in 3 darts? Tap below.')));
  } else if (s.type === 'checkout') {
    const rest = s.rests[s.pos];
    const route = s.route || checkoutTableFull(rest) || [];
    focus = el('div', { class: 'kpi', style: 'width:100%' },
      el('div', { class: 'label' }, L(`Rest ${rest} · Route`, `Left ${rest} · Route`)),
      el('div', { class: 'value', style: 'font-size:26px' }, route.join('  ')),
      el('div', { class: 'small muted' }, L(`${s.done}/${s.rests.length} Reste · ${s.routeHits} Treffer · ${s.misses} Fehler`, `${s.done}/${s.rests.length} finishes · ${s.routeHits} hits · ${s.misses} misses`))
    );
  }
  if (focus) { focus.classList.add('tr-focus'); focus.append(el('div', { class: 'tr-darts num' }, `${s.throws.length} ${L('Darts geworfen', 'darts thrown')}`)); }
  view.append(focus || el('div'));

  if (s.type === 'bogey') {
    view.append(el('div', { class: 'row', style: 'margin-top:12px' },
      el('button', { class: 'btn primary', style: 'flex:1;min-height:52px;font-size:16px', onclick: () => {
        const ev = applyBogeyAnswer(s, true);
        store.save();
        if (ev.type === 'done') { toast(ev.message, 2200); finishTraining(session); return; }
        rerender();
      } }, L('JA, finishbar', 'YES, finishable')),
      el('button', { class: 'btn', style: 'flex:1;min-height:52px;font-size:16px', onclick: () => {
        const ev = applyBogeyAnswer(s, false);
        store.save();
        if (ev.type === 'done') { toast(ev.message, 2200); finishTraining(session); return; }
        rerender();
      } }, L('NEIN, Bogey', 'NO, Bogey'))));
  }

  const boardwrap = el('div', { class: 'boardwrap' });
  const werfen = (kind, number) => {
    clearQueue();
    session.snapshots.push(JSON.stringify(s));
    const t = makeThrow(kind, number);
    const ev = applyTrainingDart(s, t);
    if (ev.message) toast(ev.message, 1400);
    if (ev.type === 'done') { finishTraining(session); return; }
    store.save();
    rerender();
  };
  const board = buildBoard({ onThrow: (seg) => werfen(seg.kind, seg.number), highlight: trainingTargetCodes(s) });
  boardwrap.append(board);
  if (s.type !== 'bogey') {
    // 13.12.: Fehlwurf neben die Scheibe war nicht eintragbar, die Flaeche unter dem Board war leer
    view.append(boardwrap, el('div', { class: 'tr-foot' },
      el('p', { class: 'tr-hint' }, L('Tippe das Feld, das du getroffen hast.', 'Tap the segment you hit.')),
      el('button', { class: 'btn wide tr-miss', type: 'button', onclick: () => werfen('miss', 0) }, L('Daneben', 'Missed the board'))));
  }

}

function finishTraining(session) {
  const s = session.state;
  const lbl = trainingLabel(s.type);
  const sum = trainingSummary(s);
  const record = {
    id: uid(), kind: 'training', mode: s.type, label: lbl,
    date: session.date || new Date().toISOString(),
    players: [s.player],
    results: [{ player: s.player, done: s.finished }],
    summary: {
      headline: sum.headline, detail: sum.detail,
      darts: s.throws.length,
      score: s.score ?? null, hits: s.hits ?? null,
      dartsOnTarget: s.type === 't20' ? 25 : s.type === 'checkout' ? s.rests?.length : null
    },
    boardThrows: s.throws.filter(t => t.k !== 'sum').map(t => ({ p: s.player, c: t.c, k: t.k, n: t.n, v: t.v }))
  };
  addGame(store.state, record);
  autoSync('training');
  store.state.session = null;
  store.save();
  window.__DARTPRO_SESSION_ACTIVE = false;
  clearQueue();
  const view = document.getElementById('view');
  view.innerHTML = '';
  view.append(
    el('p', { class: 'kicker' }, L('Training beendet', 'Training Complete')),
    el('div', { class: 'panel center' },
      el('h2', {}, lbl),
      el('div', { class: 'value num', style: 'font-size:40px;font-weight:800;color:#f4f4f2' }, sum.headline),
      sum.detail ? el('div', { class: 'muted' }, sum.detail) : '',
      el('div', { class: 'muted small mt' }, L(`${s.throws.length} Darts, Ergebnis zählt für deine Wochen-Statistik`, `${s.throws.length} darts, result counts toward your weekly stats`))
    ),
    el('div', { class: 'row', style: 'justify-content:center' },
      el('button', { class: 'btn primary', onclick: () => { startTraining(s.type); } }, L('Nochmal', 'Again')),
      el('button', { class: 'btn', onclick: () => { location.hash = '#/stats'; rerender(); } }, L('Zur Statistik', 'View Stats')),
      el('button', { class: 'btn ghost', onclick: () => { location.hash = '#/training'; rerender(); } }, L('Übersicht', 'Overview'))
    )
  );
}
