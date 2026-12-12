// Netzwerk: Login/Register, Freundescode, Freunde, Online-Match, Cloud-Sync.
// (Wird mit dem API-Layer befüllt; diese Datei enthaelt die komplette UI.)

import { el, icon, toast } from '/js/util.js';
import { store, rerender } from '/js/app.js';
import { api, setToken, getAuth } from '/js/api.js';
import { syncNow } from '/js/sync.js';

export function renderOnline(view) {
  const auth = getAuth();
  view.innerHTML = '';
  view.append(el('p', { class: 'kicker' }, 'Netzwerk'),
    el('h1', { class: 'serif', style: 'margin:0 0 14px;font-size:30px' }, 'Freunde & Online-Match'));

  if (!auth) return renderAuth(view);

  view.append(el('div', { class: 'panel' },
    el('div', { class: 'row', style: 'justify-content:space-between' },
      el('div', {},
        el('div', { style: 'font-weight:800;font-size:20px' }, auth.name),
        el('div', { class: 'sub muted' }, 'Dein Freundescode'),
        el('div', { class: 'num', style: 'font-size:34px;font-weight:800;color:#ffffff;letter-spacing:.12em' }, auth.friendCode)
      ),
      el('div', { class: 'row' },
        el('button', {
          class: 'btn small', onclick: () => {
            navigator.clipboard?.writeText(auth.friendCode).then(() => toast('Freundescode kopiert'), () => toast(auth.friendCode));
          }
        }, 'Code kopieren'),
        el('button', {
          class: 'btn small danger', onclick: async () => {
            setToken(null);
            store.state.auth = null;
            store.save();
            rerender();
          }
        }, 'Abmelden')
      )
    ),
    emailBox(auth),
    el('div', { class: 'small muted mt' }, `Cloud-Sync: ${store.state.lastSyncAt ? new Date(store.state.lastSyncAt).toLocaleString('de-DE') : 'noch nicht synchronisiert'}`),
    el('div', { class: 'row mt' },
      el('button', { class: 'btn small', onclick: async () => { toast('Sync läuft…'); const r = await syncNow(); toast(r.ok ? `Sync ok: ${r.uploaded} hoch, ${r.downloaded} runter` : 'Sync fehlgeschlagen: ' + (r.error || '')); rerender(); } }, 'Jetzt synchronisieren')
    )
  ));

  renderFriends(view);
  renderMatches(view);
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

async function renderFriends(view) {
  const panel = el('div', { class: 'panel' }, el('h2', {}, 'Freunde'));
  view.append(panel);
  const codeInput = el('input', { type: 'text', placeholder: 'Freundescode (6 Ziffern)', inputmode: 'numeric', maxlength: 6, style: 'max-width:220px' });
  const list = el('div', { class: 'list' });
  panel.append(
    el('div', { class: 'row' },
      codeInput,
      el('button', {
        class: 'btn', onclick: async () => {
          try {
            await api.addFriend(codeInput.value.trim());
            codeInput.value = '';
            toast('Freund hinzugefügt');
            rerender();
          } catch (e) { toast(e.message || 'Fehler'); }
        }
      }, icon('i-plus'), 'Hinzufügen')
    ),
    list
  );
  try {
    const friends = await api.friends();
    store.state.friends = friends.map(f => ({ userId: f.userId, name: f.name }));
    store.save(); // KAY 11.11.: Freunde auch im Setup (lokal spielbar) anzeigen
    const rank = await api.ranking();
    const byId = new Map(rank.map(r => [r.userId, r]));
    // KAY 12.12.: laeuft schon ein Match mit diesem Freund, OEFFNEN statt einem zweiten (Duplikate).
    const activeByFriend = new Map();
    try {
      for (const m of await api.matches()) {
        if (m.status === 'active' && m.opponentName && !activeByFriend.has(m.opponentName.toLowerCase())) activeByFriend.set(m.opponentName.toLowerCase(), m);
      }
    } catch (e) { /* Matches optional */ }
    if (!friends.length) {
      list.append(el('p', { class: 'muted' }, 'Noch keine Freunde, teile deinen Freundescode oder füge einen Code hinzu.'));
    }
    for (const f of friends) {
      const r = byId.get(f.userId);
      const active = activeByFriend.get(String(f.name).toLowerCase());
      list.append(el('div', { class: 'listitem' },
        el('div', { class: 'grow' },
          el('div', { class: 'title' }, f.name),
          el('div', { class: 'sub num' }, r ? `Avg ${r.avg3 ?? '-'} · Checkout ${r.checkoutPct ?? '-'}% · 180er ${r.max180}` : 'keine Stats synchronisiert')),
        el('button', {
          class: 'btn small', onclick: () => {
            location.hash = '#/stats/compare/' + encodeURIComponent(f.name);
          }
        }, 'Vergleich'),
        ...(active ? [el('button', {
          class: 'btn small primary', onclick: () => { location.hash = '#/match/' + active.matchId; rerender(); }
        }, 'Öffnen')] : []),
        el('button', {
          class: 'btn small' + (active ? '' : ' primary'), onclick: async () => {
            try {
              const m = await api.createMatch(f.userId, { start: 501, doubleOut: true, firstTo: 3 });
              location.hash = '#/match/' + m.matchId;
              rerender();
            } catch (e) { toast(e.message || 'Fehler'); }
          }
        }, active ? 'Neues Match' : 'Match anbieten'),
        el('button', {
          class: 'btn small danger', onclick: async () => {
            if (!confirm(`${f.name} entfernen?`)) return;
            await api.removeFriend(f.userId);
            rerender();
          }
        }, 'X')
      ));
    }
    // Rangliste
    if (rank.length) {
      const tbl = el('table', { class: 'rank-table mt' },
        el('thead', {}, el('tr', {}, el('th', {}, '#'), el('th', {}, 'Spieler'), el('th', {}, 'Avg'), el('th', {}, 'Checkout'), el('th', {}, '180er'), el('th', {}, 'Siege'))),
        el('tbody', {}, ...rank.map((r, i) => el('tr', {},
          el('td', {}, String(i + 1)),
          el('td', {}, r.name + (r.userId === getAuth()?.userId ? ' (du)' : '')),
          el('td', {}, r.avg3 != null ? String(r.avg3).replace('.', ',') : '-'),
          el('td', {}, r.checkoutPct != null ? r.checkoutPct + '%' : '-'),
          el('td', {}, String(r.max180 ?? 0)),
          el('td', {}, String(r.wins ?? 0))
        )))
      );
      panel.append(el('h2', { class: 'mt' }, 'Rangliste'), tbl);
    }
  } catch (e) {
    list.append(el('p', { class: 'muted small' }, 'Netzwerk nicht erreichbar: ' + (e.message || '')));
  }
}

async function renderMatches(view) {
  const panel = el('div', { class: 'panel' }, el('h2', {}, 'Online-Matches'));
  view.append(panel);
  try {
    const matches = await api.matches();
    if (!matches.length) {
      panel.append(el('p', { class: 'muted' }, 'Keine laufenden Matches. Biete einem Freund eins an.'));
      return;
    }
    for (const m of matches) {
      const opp = m.opponentName;
      panel.append(el('div', { class: 'listitem' },
        el('div', { class: 'grow' },
          el('div', { class: 'title' }, `gegen ${opp}`),
          el('div', { class: 'sub num' }, `${m.start} DO · ${m.legsWonMe}:${m.legsWonOpp} · ${m.status === 'active' ? 'läuft, du bist ' + (m.myTurn ? 'am Zug' : 'nicht am Zug') : m.status}`)),
        m.status === 'active' ? el('button', {
          class: 'btn small primary', onclick: () => {
            location.hash = '#/match/' + m.matchId;
            rerender();
          }
        }, 'Öffnen') : el('span', { class: 'chip small' }, m.status === 'finished' ? 'beendet' : m.status)
      ));
    }
  } catch (e) {
    panel.append(el('p', { class: 'muted small' }, 'Nicht erreichbar: ' + (e.message || '')));
  }
}
