// Cloud-Sync: lokale Games (per UUID) hochladen, fremde/neue runterladen, merge.

import { api, getAuth } from '/js/api.js';
import { store } from '/js/app.js';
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
    store.state.lastSyncAt = new Date().toISOString();
    store.save();
    return { ok: true, uploaded: pushed.saved ?? 0, downloaded };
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
      toast(L('Sicherung fehlgeschlagen: ', 'Backup failed: ') + erg.error);
    }
  } catch (e) { /* nie blockierend */ }
}
