// Cloud-Sync: lokale Games (per UUID) hochladen, fremde/neue runterladen, merge.

import { api, getAuth } from '/js/api.js';
import { store, rerender } from '/js/app.js';
import { parkActiveSession } from '/js/core/multisession.js';
import { toast } from '/js/util.js';
import { L } from '/js/core/i18n.js';

export async function syncNow() {
  const auth = getAuth();
  if (!auth?.token) return { ok: false, error: L('nicht eingeloggt', 'not signed in') };
  try {
    let mine = store.state.games.filter(g => g.id);
    const pushed = await api.syncPush(mine);
    // Auf dem Server geloeschte Spiele (z.B. Testwuerfe) verschwinden auch vom Geraet.
    if (pushed.removed && pushed.removed.length) {
      const gone = new Set(pushed.removed);
      store.state.games = store.state.games.filter(g => !gone.has(g.id));
      mine = mine.filter(g => !gone.has(g.id));
    }
    const since = store.state.lastSyncAt || '';
    const pulled = await api.syncPull(since);
    const byId = new Map(store.state.games.map(g => [g.id, g]));
    let downloaded = 0;
    for (const g of pulled.games || []) {
      if (!byId.has(g.id)) { byId.set(g.id, g); downloaded++; }
    }
    store.state.games = [...byId.values()].sort((a, b) => (a.date || '').localeCompare(b.date || ''));
    // Einmalige Spiel-Wiederherstellung vom Server einspielen (z.B. nach versehentlichem Abbruch)
    let restored = false;
    if (pulled.restoreSession && pulled.restoreSession.session && pulled.restoreSession.id) {
      const rs = pulled.restoreSession.session;
      const lastSets = Number(store.state?.settings?.lastSetsTo || 0);
      if (lastSets >= 3 && rs.state && rs.state.setsTo) rs.state.setsTo = lastSets;
      if (store.state.session && store.state.session.key !== rs.key) parkActiveSession(store.state);
      store.state.session = rs;
      restored = true;
      store.save();
      try { await api.syncRestoreAck(pulled.restoreSession.id); } catch (e) {}
      const names = (rs.state?.players || []).map(p => p.name).join(' vs ');
      const rem = (rs.state?.leg?.remaining || []).join(' : ');
      toast(L('Spiel wiederhergestellt: ', 'Match restored: ') + names + (rem ? ' (' + rem + ')' : ''));
      try { rerender(); } catch (e) {}
    }
    store.state.lastSyncAt = new Date().toISOString();
    store.save();
    return { ok: true, uploaded: pushed.saved ?? 0, downloaded, restored };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}

export async function autoSync(reason) {
  const auth = getAuth();
  if (!auth || !auth.token) return; // nicht eingeloggt: still
  try {
    const erg = await syncNow();
    if (erg && erg.ok) {
      store.state.lastAutoSyncOk = new Date().toISOString();
      store.save();
    } else if (erg && erg.error) {
      // KAY 17.12.: Offline-App - fehlendes/wackliges Netz ist normal, kein Hinweis. Naechster Sync holt alles nach.
      const netz = (typeof navigator !== 'undefined' && navigator.onLine === false) || /fetch|network|abort|load failed|timeout|HTTP 5\d\d/i.test(String(erg.error));
      if (!netz) toast(L('Sicherung fehlgeschlagen: ', 'Backup failed: ') + erg.error);
    }
  } catch (e) { /* nie blockierend */ }
}
