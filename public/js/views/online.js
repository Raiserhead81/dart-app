// Netzwerk: Login/Register, Freundescode, Freunde, Online-Match, Cloud-Sync.
// (Wird mit dem API-Layer befüllt; diese Datei enthaelt die komplette UI.)

import { el, icon, toast } from '/js/util.js';
import { store, rerender } from '/js/app.js';
import { api, setToken, getAuth } from '/js/api.js';
import { syncNow } from '/js/sync.js';

// KAY 13.12.: Netzwerk neu ("sieht scheisse aus"): Matches zuerst, Freunde als Karten mit klaren
// Aktionen, Rangliste als Liste (keine abgeschnittene Tabelle), Konto + Code + Sync unten in einer Karte.
const initial = (n) => String(n || '?').trim().charAt(0).toUpperCase();
const num = (v, d = 1) => v == null || v === '' ? '-' : Number(v).toFixed(d).replace('.', ',');

export function renderOnline(view) {
  const auth = getAuth();
  view.innerHTML = '';
  view.className = 'view view-net';
  view.append(el('p', { class: 'kicker' }, 'Netzwerk'),
    el('h1', { class: 'display' }, auth ? 'Freunde' : 'Freunde & Online-Match'));

  if (!auth) return renderAuth(view);

  const matchesBox = el('section', { class: 'net-sec' });
  const friendsBox = el('section', { class: 'net-sec' });
  const rankBox = el('section', { class: 'net-sec' });
  view.append(matchesBox, friendsBox, rankBox, accountCard(auth));
  loadNetwork(matchesBox, friendsBox, rankBox);
}

function secHead(title, extra) {
  return el('div', { class: 'net-head' }, el('h2', { class: 'display' }, title), extra || null);
}

function accountCard(auth) {
  const copy = el('button', { class: 'net-copy', 'aria-label': 'Freundescode kopieren', onclick: () => {
    navigator.clipboard?.writeText(auth.friendCode).then(() => toast('Freundescode kopiert'), () => toast(auth.friendCode));
  } }, 'Kopieren');
  const syncBtn = el('button', { class: 'btn small', onclick: async () => {
    toast('Sync läuft…');
    const r = await syncNow();
    toast(r.ok ? `Sync ok: ${r.uploaded} hoch, ${r.downloaded} runter` : 'Sync fehlgeschlagen: ' + (r.error || ''));
    rerender();
  } }, icon('i-upload'), 'Jetzt synchronisieren');
  const when = store.state.lastSyncAt ? new Date(store.state.lastSyncAt).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : null;
  return el('section', { class: 'net-sec' },
    secHead('Dein Konto'),
    el('div', { class: 'net-card net-account' },
      el('div', { class: 'net-me' },
        el('span', { class: 'net-av me' }, initial(auth.name)),
        el('div', { class: 'net-me-txt' }, el('b', {}, auth.name), el('span', {}, 'Angemeldet'))),
      el('div', { class: 'net-code' },
        el('div', {}, el('span', { class: 'net-label' }, 'Dein Freundescode'), el('b', { class: 'num' }, auth.friendCode)),
        copy),
      el('p', { class: 'net-note' }, 'Gib den Code an Freunde weiter. Sie tragen ihn unter Freunde ein.'),
      emailBox(auth),
      el('div', { class: 'net-sync' },
        el('span', {}, when ? 'Zuletzt synchronisiert ' + when : 'Noch nicht synchronisiert'),
        syncBtn),
      el('button', { class: 'net-logout', onclick: () => {
        setToken(null); store.state.auth = null; store.save(); rerender();
      } }, 'Abmelden')));
}

async function loadNetwork(matchesBox, friendsBox, rankBox) {
  const me = getAuth();
  // Freund hinzufuegen (immer sichtbar, auch ohne Netz)
  const codeInput = el('input', { type: 'text', placeholder: 'Code eingeben', inputmode: 'numeric', maxlength: 6, 'aria-label': 'Freundescode' });
  const addRow = el('div', { class: 'net-add' }, codeInput, el('button', { class: 'btn primary', onclick: async () => {
    try { await api.addFriend(codeInput.value.trim()); codeInput.value = ''; toast('Freund hinzugefügt'); rerender(); }
    catch (e) { toast(e.message || 'Fehler'); }
  } }, icon('i-plus'), 'Hinzufügen'));
  const list = el('div', { class: 'net-list' });
  friendsBox.append(secHead('Freunde'), list, addRow);

  let friends = [], rank = [], matches = [];
  try {
    [friends, rank, matches] = await Promise.all([api.friends(), api.ranking().catch(() => []), api.matches().catch(() => [])]);
  } catch (e) {
    list.append(el('p', { class: 'net-empty' }, 'Netzwerk nicht erreichbar. ' + (e.message || '')));
    return;
  }
  store.state.friends = friends.map(f => ({ userId: f.userId, name: f.name }));
  store.save(); // KAY 11.11.: Freunde auch im Setup (lokal spielbar) anzeigen
  const byId = new Map(rank.map(r => [r.userId, r]));
  const active = matches.filter(m => m.status === 'active');
  const activeByFriend = new Map();
  for (const m of active) if (m.opponentName && !activeByFriend.has(m.opponentName.toLowerCase())) activeByFriend.set(m.opponentName.toLowerCase(), m);

  // ---- Online-Matches ----
  if (active.length) {
    active.sort((a, b) => (b.myTurn ? 1 : 0) - (a.myTurn ? 1 : 0));
    const mine = active.filter(m => m.myTurn).length;
    matchesBox.append(secHead('Online-Matches', mine ? el('span', { class: 'net-pill red' }, mine === 1 ? '1 wartet auf dich' : mine + ' warten auf dich') : null));
    const ml = el('div', { class: 'net-list' });
    for (const m of active) {
      ml.append(el('button', { class: 'net-card net-match' + (m.myTurn ? ' turn' : ''), onclick: () => { location.hash = '#/match/' + m.matchId; rerender(); } },
        el('span', { class: 'net-av' }, initial(m.opponentName)),
        el('span', { class: 'net-mid' },
          el('b', {}, m.opponentName || '?'),
          el('span', { class: 'num' }, `${m.start} · Legs ${m.legsWonMe}:${m.legsWonOpp}`)),
        el('span', { class: 'net-pill' + (m.myTurn ? ' red' : '') }, m.myTurn ? 'Du bist dran' : 'Gegner dran'),
        el('span', { class: 'net-chev', 'aria-hidden': 'true' }, '›')));
    }
    matchesBox.append(ml);
  } else matchesBox.remove();

  // ---- Freunde ----
  if (!friends.length) list.append(el('p', { class: 'net-empty' }, 'Noch keine Freunde. Teile deinen Freundescode oder trag unten einen Code ein.'));
  for (const f of friends) {
    const r = byId.get(f.userId);
    const act = activeByFriend.get(String(f.name).toLowerCase());
    const stat = (v, l) => el('span', { class: 'net-stat' }, el('b', { class: 'num' }, v), el('small', {}, l));
    const play = el('button', { class: 'btn primary', onclick: async () => {
      if (act) { location.hash = '#/match/' + act.matchId; rerender(); return; }
      try { const m = await api.createMatch(f.userId, { start: 501, doubleOut: true, firstTo: 3 }); location.hash = '#/match/' + m.matchId; rerender(); }
      catch (e) { toast(e.message || 'Fehler'); }
    } }, icon('i-target'), act ? 'Match öffnen' : 'Match anbieten');
    const more = [el('button', { class: 'btn', onclick: () => { location.hash = '#/stats/compare/' + encodeURIComponent(f.name); } }, icon('i-chart'), 'Vergleich')];
    if (act) more.push(el('button', { class: 'btn', onclick: async () => {
      try { const m = await api.createMatch(f.userId, { start: 501, doubleOut: true, firstTo: 3 }); location.hash = '#/match/' + m.matchId; rerender(); }
      catch (e) { toast(e.message || 'Fehler'); }
    } }, icon('i-plus'), 'Neues Match'));
    list.append(el('div', { class: 'net-card net-friend' },
      el('div', { class: 'net-fhead' },
        el('span', { class: 'net-av' }, initial(f.name)),
        el('b', { class: 'net-fname' }, f.name),
        el('button', { class: 'net-remove', 'aria-label': f.name + ' entfernen', title: 'Entfernen', onclick: async () => {
          if (!confirm(`${f.name} aus deinen Freunden entfernen?`)) return;
          await api.removeFriend(f.userId); rerender();
        } }, icon('i-x'))),
      r ? el('div', { class: 'net-stats' },
        stat(num(r.avg3), 'Ø 3 Darts'), stat(r.checkoutPct != null ? r.checkoutPct + ' %' : '-', 'Checkout'), stat(String(r.max180 ?? 0), '180er'), stat(String(r.wins ?? 0), 'Siege'))
        : el('p', { class: 'net-note' }, 'Noch keine Statistik synchronisiert.'),
      el('div', { class: 'net-actions' }, play, ...more)));
  }

  // ---- Rangliste ----
  if (rank.length) {
    const rl = el('div', { class: 'net-card net-rank' });
    rank.forEach((r, i) => {
      const isMe = r.userId === me?.userId;
      rl.append(el('div', { class: 'net-rrow' + (isMe ? ' me' : '') },
        el('span', { class: 'net-rpos num' + (i === 0 ? ' top' : '') }, String(i + 1)),
        el('span', { class: 'net-rname' }, el('b', {}, r.name + (isMe ? ' (du)' : '')),
          el('small', { class: 'num' }, `Checkout ${r.checkoutPct != null ? r.checkoutPct + ' %' : '-'} · ${r.max180 ?? 0}× 180 · ${r.wins ?? 0} Siege`)),
        el('span', { class: 'net-ravg num' }, num(r.avg3), el('small', {}, 'Ø'))));
    });
    rankBox.append(secHead('Rangliste'), rl);
  } else rankBox.remove();
}

// KAY 05.12.: E-Mail fuers Konto (Passwort vergessen). Fehlt sie, deutlicher Hinweis + Feld.
function emailBox(auth) {
  const box = el('div', { class: 'mailbox mt' });
  const paint = (me) => {
    box.innerHTML = '';
    if (me && me.hasEmail) {
      box.append(el('div', { class: 'small muted' }, 'E-Mail für „Passwort vergessen“: ' + me.email));
      return;
    }
    const inp = el('input', { type: 'email', placeholder: 'name@beispiel.de', autocomplete: 'email', inputmode: 'email' });
    box.append(
      el('div', { class: 'mailhint' }, 'Hinterlege deine E-Mail, damit du dein Passwort zurücksetzen kannst.'),
      el('div', { class: 'mailrow' }, inp, el('button', { class: 'btn primary small', onclick: async () => {
        try { await api.setEmail(inp.value.trim()); toast('E-Mail gespeichert'); paint(await api.me()); }
        catch (e) { toast(e.message || 'Fehler'); }
      } }, 'Speichern'))
    );
  };
  api.me().then(paint).catch(() => {});
  return box;
}

function renderAuth(view) {
  // KAY 05.12.: Modi login | register | forgot (Code anfordern) | reset (Code + neues Passwort)
  let mode = 'login';
  const name = el('input', { type: 'text', placeholder: 'Spielername', maxlength: 24, autocomplete: 'username' });
  const email = el('input', { type: 'email', placeholder: 'name@beispiel.de', maxlength: 254, autocomplete: 'email', inputmode: 'email' });
  const pass = el('input', { type: 'password', placeholder: 'Mindestens 8 Zeichen', autocomplete: 'current-password' });
  const code = el('input', { type: 'text', placeholder: '6-stelliger Code', maxlength: 6, inputmode: 'numeric', autocomplete: 'one-time-code' });
  const f = (label, inp) => el('label', { class: 'field' }, el('span', {}, label), inp);
  // KAY 05.12.: Auge zum Anzeigen/Verbergen des Passworts
  const eye = el('button', { type: 'button', class: 'pw-eye', title: 'Passwort anzeigen', 'aria-label': 'Passwort anzeigen', onclick: (e) => {
    e.preventDefault();
    const show = pass.type === 'password';
    pass.type = show ? 'text' : 'password';
    eye.replaceChildren(icon(show ? 'i-eye-off' : 'i-eye'));
    eye.title = show ? 'Passwort verbergen' : 'Passwort anzeigen';
    eye.setAttribute('aria-label', eye.title);
  } }, icon('i-eye'));
  const passWrap = el('div', { class: 'pw-wrap' }, pass, eye);
  const fName = f('Name', name), fMail = f('E-Mail', email), fPass = f('Passwort', passWrap), fCode = f('Code aus der E-Mail', code);
  const info = el('p', { class: 'small muted', style: 'margin-top:12px' });
  const title = el('h2', {}, 'Konto');
  const lead = el('p', { class: 'small muted' });

  const finishLogin = async (res, msg) => {
    setToken(res.token);
    store.state.auth = { token: res.token, name: res.name, friendCode: res.friendCode, userId: res.userId, hasEmail: res.hasEmail };
    // Profil anlegen/verknuepfen: Profil bekommt die accountId (Statistik lokal+online)
    const { addProfile } = await import('/js/core/storage.js');
    if (!store.state.profiles.some(p => p.name === res.name)) addProfile(store.state, res.name);
    const prof = store.state.profiles.find(p => p.name === res.name);
    if (prof) prof.accountId = res.userId;
    store.state.friendsLoaded = false;
    store.state.activeProfile = res.name;
    store.save();
    toast(msg);
    rerender();
  };

  const submit = el('button', {
    class: 'btn primary wide', onclick: async () => {
      submit.disabled = true;
      try {
        if (mode === 'login') await finishLogin(await api.login(name.value.trim(), pass.value), 'Willkommen zurück!');
        else if (mode === 'register') {
          const res = await api.register(name.value.trim(), pass.value, email.value.trim());
          await finishLogin(res, `Konto erstellt · Freundescode ${res.friendCode}`);
        } else if (mode === 'forgot') {
          if (!name.value.trim()) throw new Error('Name oder E-Mail eingeben');
          const r = await api.forgot(name.value.trim());
          setMode('reset');
          info.textContent = r.message || 'Code ist unterwegs. Schau in dein Postfach (auch im Spam-Ordner).';
        } else if (mode === 'reset') {
          const res = await api.reset(name.value.trim(), code.value.trim(), pass.value);
          await finishLogin(res, 'Neues Passwort gesetzt, du bist eingeloggt');
        }
      } catch (e) { toast(e.message || 'Fehler'); }
      finally { submit.disabled = false; }
    }
  });
  const forgotBtn = el('button', { class: 'linkbtn', onclick: () => setMode('forgot') }, 'Passwort vergessen?');
  const haveCodeBtn = el('button', { class: 'linkbtn', onclick: () => setMode('reset') }, 'Ich habe schon einen Code');
  const switchBtn = el('button', { class: 'btn ghost small', onclick: () => setMode(mode === 'register' ? 'login' : mode === 'login' ? 'register' : 'login') });

  function setMode(m) {
    mode = m;
    fMail.hidden = m !== 'register';
    fPass.hidden = m === 'forgot';
    fCode.hidden = m !== 'reset';
    forgotBtn.hidden = m !== 'login';
    haveCodeBtn.hidden = m !== 'forgot';
    fName.querySelector('span').textContent = (m === 'forgot' || m === 'reset') ? 'Name oder E-Mail' : 'Name';
    fPass.querySelector('span').textContent = m === 'reset' ? 'Neues Passwort' : 'Passwort';
    pass.autocomplete = (m === 'register' || m === 'reset') ? 'new-password' : 'current-password';
    title.textContent = { login: 'Einloggen', register: 'Konto erstellen', forgot: 'Passwort vergessen', reset: 'Neues Passwort' }[m];
    lead.textContent = {
      login: 'Für Online-Matches, Freundes-Rangliste und geräteübergreifende Statistik. Offline-Spiele bleiben immer lokal gespeichert.',
      register: 'Die E-Mail brauchst du nur, falls du dein Passwort vergisst. Wir schicken dir keine Werbung.',
      forgot: 'Gib deinen Spielernamen oder deine E-Mail ein. Wir schicken dir einen 6-stelligen Code.',
      reset: 'Gib den Code aus der E-Mail und dein neues Passwort ein.'
    }[m];
    submit.textContent = { login: 'Einloggen', register: 'Konto erstellen', forgot: 'Code per E-Mail schicken', reset: 'Passwort speichern' }[m];
    switchBtn.textContent = m === 'login' ? 'Neu hier? Konto erstellen' : 'Zurück zum Einloggen';
    if (m !== 'reset') info.textContent = '';
  }
  setMode('login');

  view.append(el('div', { class: 'panel auth-panel' },
    title, lead, fName, fMail, fPass, fCode,
    el('div', { class: 'auth-forgot' }, forgotBtn, haveCodeBtn),
    submit, info, el('div', { class: 'center mt' }, switchBtn)
  ));
}
