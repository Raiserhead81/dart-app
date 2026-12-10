function vorX(iso) {
  if (!iso) return 'noch nie';
  const min = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (min < 1) return 'gerade eben';
  if (min < 60) return 'vor ' + min + ' Min';
  if (min < 1440) return min < 120 ? 'vor 1 Std' : 'vor ' + Math.round(min / 60) + ' Std';
  return 'vor ' + Math.round(min / 1440) + ' Tagen';
}
// Profil & Einstellungen: Profile, Export/Import, Caller-Einstellungen, App-Info.

import { getTheme, setTheme } from '/js/theme.js';
import { addProfile, setActiveProfile, exportJSON, importJSON, MAX_PROFILES } from '/js/core/storage.js';
import { el, icon, toast, download } from '/js/util.js';
import { store, rerender } from '/js/app.js';
import { configureCaller, callerSettings, unlockAudio } from '/js/caller-voice.js';
import { isStore, licenseState, TRIAL_DAYS } from '/js/store.js';
const GEMIVO_WORLD = 'https://gemivo.de/store/welt.html';
import { startManualUpdateCheck } from '/js/update-manual.js';
import { autoKalibriere, setCal, saveCal, camCalRef, setzeTorch, setzeAnsichtsZoom, leseAnsichtsZoom } from '/js/views/camera.js';

export function renderProfile(view) {
  const s = store.state;
  view.innerHTML = '';
  // Karten-Look als Token-Werte inline: app.css Zeile 1 ist ein Markdown-Fence => :root-Tokens tot (--card/--line/--ink leer).
  // Entspricht exakt var(--card)/var(--line)/var(--ink) — sobald der Fence entfernt ist, harmlos redundant.
  const card = el('div', { class: 'setup-card', style: 'background:#12211a;border:1px solid #26402f;color:#f3ecdb' });
  const blockTitel = (t) => el('div', { style: 'font-size:14px;font-weight:800;color:#f3ecdb;line-height:1.3;margin:18px 0 6px;border-left:3px solid #c9ab72;padding-left:10px' }, t);
  const desc = (t, m) => el('p', { style: 'font-size:13px;color:#d5dae1;line-height:1.5;margin:' + (m || '0 0 10px') }, t);

  // ---------- SEKTION 1: PROFILE ----------
  const nameInput = el('input', { class: 'input', type: 'text', placeholder: 'Name', maxlength: 24 });
  card.append(
    el('div', { class: 'sect-head first' }, el('span', { class: 'snr' }, '1'), ' Profile'),
    desc(`${s.profiles.length} von ${MAX_PROFILES} Profilen, Statistiken je Spieler getrennt.`),
    el('div', { class: 'list' },
      ...(s.profiles.length ? s.profiles.map(p => el('div', { class: 'listitem', style: 'flex-direction:column;align-items:stretch;gap:6px' + (s.activeProfile === p.name ? ';border-color:#c9ab72 !important' : '') },
        el('div', { class: 'row' },
          el('div', { class: 'title grow', style: 'font-size:16px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis' }, p.name),
          s.activeProfile === p.name ? el('span', { class: 'chip on small' }, 'aktiv') : ''
        ),
        el('div', { class: 'sub' }, p.accountId ? 'Konto: ' + (p.accountName || (typeof getAuth === 'function' && getAuth() && getAuth().name) || 'verbunden') : 'lokal',
          p.friendCode ? [' · ', el('span', { class: 'mono', style: 'color:#c9ab72;font-weight:800' }, 'Code ' + p.friendCode)] : ''),
        s.activeProfile === p.name ? el('div', { style: 'font-size:12.5px;color:#bdbfaa;line-height:1.45' }, 'Aktives Profil, zum Löschen erst ein anderes Profil aktiv setzen.') : '',
        s.activeProfile !== p.name ? el('div', { class: 'row' },
          el('button', { class: 'btn small', onclick: () => { setActiveProfile(s, p.name); store.save(); rerender(); } }, 'aktiv setzen'),
          el('button', { class: 'btn small danger', style: 'border-color:#a33 !important;color:#e88 !important', onclick: () => {
            if (confirm(`Profil „${p.name}“ inkl. Spiele löschen?`)) {
              s.profiles = s.profiles.filter(x => x.name !== p.name);
              s.games = s.games.filter(g => !(g.results || []).some(r => r.player === p.name));
              if (s.activeProfile === p.name) s.activeProfile = s.profiles[0]?.name || null;
              store.save(); rerender();
            }
          } }, 'Löschen')
        ) : ''
      )) : [el('div', { class: 'listitem' }, el('p', { class: 'muted small', style: 'margin:0' }, 'Noch kein Profil, leg eins an.'))])
    ),
    el('div', { class: 'row mt' },
      el('div', { class: 'spinput', style: 'flex:1 1 130px;min-width:0;--pc:transparent;padding-left:12px' }, nameInput),
      el('button', { class: 'btn', onclick: () => {
        const res = addProfile(s, nameInput.value);
        if (!res.ok) return toast(res.error);
        nameInput.value = '';
        store.save(); rerender();
      } }, icon('i-plus'), 'Profil anlegen')
    )
  );

  // ---------- SEKTION 2: KAMERA-KALIBRIERUNG ----------
  function kameraSektion() {
    const host = el('div', { id: 'profilkamera' });
    const status = el('div', { class: 'small', id: 'kamerastatus', style: 'font-weight:700;color:' + (store.state.settings.cameraCal ? '#f3ecdb' : '#c9ab72') }, store.state.settings.cameraCal ? '✓ kalibriert' : 'noch nicht kalibriert');
    const videoHost = el('div', { style: 'display:none;margin-top:8px;position:relative' });
    let phase = 'idle';
    const kalibBtn = el('button', { class: 'btn primary wide mt' }, '① Kalibrieren');
    const startBtn = el('button', { class: 'btn wide mt' }, 'Kamera anzeigen');
    startBtn.onclick = async () => {
      const v = el('video', { autoplay: '', playsinline: '', muted: '', style: 'width:100%;max-height:40vh;object-fit:contain;background:#000;border-radius:12px;display:block' });
      videoHost.innerHTML = '';
      videoHost.append(v);
      videoHost.style.display = '';
      kalibBtn.style.display = '';
      status.textContent = 'starte Kamera…';
      window.__profilStream = null;
      try {
        window.__profilStream = await Promise.race([
          navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false }),
          new Promise((_, rej) => setTimeout(() => rej(new Error('zu lange')), 7000))
        ]);
        v.srcObject = window.__profilStream;
        await v.play().catch(() => {});
        status.textContent = v.videoWidth ? 'Kamera läuft (' + v.videoWidth + 'px)' : 'warte auf Bild…';
        // Danach automatisch auf die gespeicherte WEITWINKEL-Linse wechseln
        try {
          const gespeichert = localStorage.getItem('dartpro.camera.lenslabel');
          if (gespeichert) {
            const devs = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'videoinput');
            const treffer = devs.find(d => d.label === gespeichert);
            if (treffer) {
              const ws2 = await Promise.race([
                navigator.mediaDevices.getUserMedia({ video: { deviceId: { exact: treffer.deviceId } }, audio: false }),
                new Promise((_, rej) => setTimeout(() => rej(new Error('lins-timeout')), 5000))
              ]);
              window.__profilStream.getTracks().forEach(t => t.stop());
              window.__profilStream = ws2;
              v.srcObject = ws2;
              await v.play().catch(() => {});
              status.textContent = 'Weitwinkel aktiv (' + v.videoWidth + 'px)';
            }
          }
        } catch (e) { /* Weitwinkel fehlgeschlagen: Standard bleibt */ }
      } catch (e) {
        status.textContent = 'FEHLER: ' + e.message;
      }
      // Zoom-Regler (rein/raus) unter dem Kamerabild
      const zoomLabel = el('span', { class: 'small muted', style: 'float:right' }, '1,0x');
      const zoom = el('input', { type: 'range', min: 30, max: 500, value: 100, step: 5, style: 'width:100%;margin:8px 0 0' });
      zoom.oninput = () => { setzeAnsichtsZoom(v, zoom.value / 100); zoomLabel.textContent = (zoom.value / 100).toFixed(1).replace('.', ',') + 'x'; };
      videoHost.append(el('div', {}, zoomLabel), zoom);
      // Manuelle Kalibrier-Taps (falls Auto versagt): Bull, dann untere Doppelkante
      v.onclick = async (ev) => {
        if (phase !== 'kalib-bull' && phase !== 'kalib-rand') return;
        const rect = v.getBoundingClientRect();
        const zoom = leseAnsichtsZoom(v);
        const lx = (ev.clientX - rect.left) / zoom, ly = (ev.clientY - rect.top) / zoom;
        const sc = Math.min(v.offsetWidth / (v.videoWidth || v.offsetWidth), v.offsetHeight / (v.videoHeight || v.offsetHeight));
        const px = (lx - (v.offsetWidth - (v.videoWidth || v.offsetWidth) * sc) / 2) / sc;
        const py = (ly - (v.offsetHeight - (v.videoHeight || v.offsetHeight) * sc) / 2) / sc;
        const c = camCalRef() || { cx: 0, cy: 0, r: 100 };
        if (phase === 'kalib-bull') { c.cx = px; c.cy = py; c.r = c.r || 100; setCal(c); phase = 'kalib-rand'; status.textContent = 'Jetzt UNTERE äußere Doppelkante antippen'; }
        else { c.r = Math.abs(py - c.cy); setCal(c); saveCal(); phase = 'idle'; status.textContent = '✓ Manuell kalibriert (R=' + Math.round(c.r) + 'px)'; kalibBtn.textContent = 'Neu kalibrieren'; }
      };
    };
    kalibBtn.style.display = 'none';
    // KAY: TORCH - Handy-LED als Scheibenbeleuchtung (Dunkelheits-Killer)
    let torchAn = false;
    const torchBtn = el('button', { class: 'btn wide mt', style: 'display:none' }, icon('i-bolt'), ' Blitz an (Scheibe beleuchten)');
    torchBtn.style.display = '';
    torchBtn.onclick = async () => {
      const t = window.__profilStream?.getVideoTracks?.()[0];
      if (!t) return;
      torchAn = !torchAn;
      const ok = await setzeTorch(t, torchAn);
      torchBtn.innerHTML = ok ? `<svg class="ic"><use href="#i-bolt"></use></svg> ${torchAn ? 'Blitz aus' : 'Blitz an'}` : 'Blitz nicht verfügbar';
      if (!ok) torchAn = false;
    };
    kalibBtn.onclick = async () => {
      const v = videoHost.querySelector('video');
      if (!v) { status.textContent = 'Erst Kamera anzeigen'; return; }
      const v2 = videoHost.querySelector('video');
      if (!v2 || !v2.videoWidth) { kalibBtn.textContent = 'Erst Kamera anzeigen!'; return; }
      kalibBtn.disabled = true;
      const erg = await autoKalibriere(v2, (p, gute) => {
        kalibBtn.textContent = 'Kalibriere… ' + p + ' %';
        status.textContent = 'Kalibriere… ' + p + ' % (' + gute + '/5 Frames erkannt)';
      });
      kalibBtn.disabled = false;
      if (erg) {
        setCal(erg); saveCal();
        kalibBtn.textContent = 'Neu kalibrieren';
        status.textContent = '✓ Automatisch kalibriert (' + Math.round(erg.r) + 'px Radius): Mitte ' + Math.round(erg.cx) + '/' + Math.round(erg.cy);
      } else {
        phase = 'kalib-bull';
        kalibBtn.textContent = 'Auto fehlgeschlagen - tippe aufs BULL';
        status.textContent = 'Automatik fand nichts (zu dunkel). TIPPE: 1. Bull-Mitte  2. untere Doppelkante';
      }
    };
    host.append(status, startBtn, videoHost, torchBtn, kalibBtn,
      el('p', { class: 'small muted', style: 'margin:10px 0 0' }, 'Handy vor die Scheibe, Kalibrieren drücken. Bei Dunkelheit: Bull und untere Doppelkante antippen.'));
    return host;
  }
  if (!isStore()) card.append(
    el('div', { class: 'sect-head' }, el('span', { class: 'snr' }, '2'), ' Kamera-Kalibrierung'),
    kameraSektion(),
    el('a', { href: '#/camera', style: 'display:inline-block;margin-top:10px;font-size:13px' }, 'Kamera-Assistent')
  );

  // ---------- SEKTION 3: CALLER ----------
  const cs = callerSettings();
  const caller = s.settings.caller || (s.settings.caller = { ...cs });
  const tgl = (key, label, hint) => {
    const an = !!caller[key];
    const b = el('button', {
      role: 'switch', 'aria-checked': an ? 'true' : 'false', 'aria-label': label,
      style: 'position:relative;flex:none;width:56px;height:44px;background:none;border:none;padding:0',
      onclick: () => { caller[key] = !caller[key]; if (key === 'enabled' && caller.enabled) unlockAudio(); configureCaller(caller); store.save(); rerender(); }
    },
      el('span', { style: 'position:absolute;left:0;top:7px;width:56px;height:30px;border-radius:999px;background:' + (an ? '#c9ab72' : '#26402f') + ';border:1.5px solid ' + (an ? '#c9ab72' : '#3f5e49') }),
      el('span', { style: 'position:absolute;top:12px;left:' + (an ? '31px' : '5px') + ';width:20px;height:20px;border-radius:50%;background:' + (an ? '#1a160c' : '#d9d0bb') })
    );
    return el('div', { class: 'listitem', style: 'flex-direction:column;align-items:stretch;gap:6px' },
      el('div', { class: 'row' }, el('div', { class: 'grow', style: 'font-weight:800;font-size:15px' }, label), b),
      el('div', { style: 'font-size:13.5px;color:#d5dae1;line-height:1.45' }, hint));
  };
  const voiceSelect = el('select', {
    style: 'min-height:46px;padding:0 12px;border-radius:12px;background:#1a2d22;color:#f3ecdb;border:1.5px solid #3f5e49;font-weight:700',
    onchange: (e) => { caller.voiceURI = e.target.value || null; configureCaller(caller); store.save(); }
  });
  function fillVoices() {
    if (!('speechSynthesis' in window)) return;
    const vs = speechSynthesis.getVoices().filter(v => v.lang.toLowerCase().startsWith(caller.lang === 'de' ? 'de' : 'en'));
    voiceSelect.innerHTML = '';
    voiceSelect.append(el('option', { value: '' }, 'Automatisch (Beste Gerätestimme)'));
    vs.forEach(v => voiceSelect.append(el('option', { value: v.voiceURI, selected: caller.voiceURI === v.voiceURI ? '' : null }, `${v.name} (${v.lang})`)));
  }
  fillVoices();
  if ('speechSynthesis' in window) speechSynthesis.onvoiceschanged = fillVoices;

  const voicesets = el('div', { id: 'voicesets' }, el('p', { class: 'muted small', style: 'margin:8px 0' }, 'Stimm-Sets werden geladen…'));
  const tempoLabel = el('span', {}, `Tempo: ${(caller.rate ?? 1).toFixed(2).replace('.', ',')}×`);
  card.append(
    el('div', { class: 'sect-head' }, el('span', { class: 'snr' }, '3'), ' Caller'),
    desc('Echte Stimm-Clips vom Server, fehlt ein Clip, bleibt es still.'),
    el('div', { class: 'list' },
      tgl('enabled', 'Caller aktiv', 'Punkte und Momente nach jeder Aufnahme, wie im TV'),
      tgl('checkout', 'Checkout-Ansage', '„Double twenty for the match“ / Route ab Rest 170'),
      tgl('dartCalls', 'Wurfpunkte je Dart', '„Treble twenty“, 180 mit Schmackes'),
      tgl('applause', 'Applaus bei Game Shot', 'Publikums-Beifall wie im TV (Mixkit CC0)')
    ),
    voicesets,
    el('div', { class: 'row mt' },
      [['en', 'Englisch'], ['de', 'Deutsch']].map(([v, l]) => el('button', {
        class: 'chip long' + (caller.lang === v ? ' on' : ''), style: 'flex:1 1 calc(50% - 8px) !important', onclick: (e) => {
          caller.lang = v; configureCaller(caller); store.save();
          [...e.currentTarget.parentNode.children].forEach(c => c.classList.remove('on'));
          e.currentTarget.classList.add('on'); fillVoices();
        }
      }, l))),
    el('label', { class: 'field', style: 'display:flex;flex-direction:column;gap:4px;margin-top:12px' }, el('span', {}, 'Gerätstimme (nur bei Set „Gerätstimme“)'), voiceSelect),
    el('label', { class: 'field', style: 'display:flex;flex-direction:column;gap:6px;margin-top:12px' }, tempoLabel,
      el('input', {
        type: 'range', min: '0.8', max: '1.4', step: '0.05', value: caller.rate ?? 1, style: 'width:100%;accent-color:#c9ab72',
        oninput: (e) => { tempoLabel.textContent = 'Tempo: ' + (parseFloat(e.target.value) || 1).toFixed(2).replace('.', ',') + '×'; },
        onchange: (e) => { caller.rate = Math.min(1.4, Math.max(.8, parseFloat(e.target.value) || 1)); configureCaller(caller); store.save(); }
      })),
    el('div', { class: 'row mt' },
      el('button', { class: 'btn wide', style: 'border-color:#c9ab72 !important', onclick: () => {
        unlockAudio();
        import('/js/caller-voice.js').then(m => { m.clearQueue(); m.callVisitEnd(170, { forMatch: true }); });
      } }, icon('i-mic'), 'Caller testen (Rest 170)'))
  );

  // Stimm-Sets dynamisch aus Manifest
  import('/js/caller-voice.js').then(async m => {
    const mf = await m.loadCallerManifest();
    voicesets.innerHTML = '';
    const full = (mf.sets || []).filter(s => s.full !== false);
    const previews = (mf.sets || []).filter(s => s.full === false);
    const voll = el('div', { class: 'list' });
    voicesets.append(blockTitel('Stimme'), voll);
    for (const s of full) {
      const tags = [s.complete === false ? 'läuft noch ein' : '', s.provider === 'elevenlabs' ? 'Premium' : ''].filter(Boolean).join(' · ');
      voll.append(el('div', { class: 'listitem' },
        el('button', {
          class: 'chip opt' + ((caller.voiceSet || 'elevenlabs-brian') === s.id ? ' on' : ''),
          style: 'flex:1 1 auto;justify-content:flex-start;padding:6px 12px',
          onclick: (e) => { caller.voiceSet = s.id; configureCaller(caller); store.save(); voicesets.querySelectorAll('.chip').forEach(c => c.classList.remove('on')); e.currentTarget.classList.add('on'); }
        },
          el('span', {},
            el('span', { style: 'display:block' }, s.label),
            tags ? el('span', { style: 'display:block;font-size:12px;font-weight:700;opacity:.75' }, tags) : ''
          )
        ),
        el('button', { class: 'chip', style: 'align-self:stretch', onclick: () => m.previewSet(s.id) }, 'Anhören')
      ));
    }
    if (previews.length) {
      voicesets.append(blockTitel('Weitere Stimmen (Vorschau)'));
      voicesets.append(el('p', { class: 'small muted', style: 'margin:0 0 8px' }, 'Antippen zum Anhören.'));
      const grid = el('div', { style: 'display:grid;grid-template-columns:1fr 1fr;grid-auto-rows:1fr;gap:8px' });
      for (const s of previews) {
        const txt = String(s.label || '').replace(/^Vorschau:\s*/, '');
        const sp = txt.search(/ - |\s\(/);                       // erst ' - ' oder ' ('
        const nm = sp > 0 ? txt.slice(0, sp).trim() : txt, bz = sp > 0 ? txt.slice(sp).replace(/^ - |\s\(/, '').replace(/\)$/, '').trim() : '';
        const mic = icon('i-mic');
        mic.style.color = '#c9ab72';
        grid.append(el('button', { class: 'chip opt', style: 'align-items:flex-start;justify-content:flex-start;min-height:62px;padding:8px 12px', onclick: () => m.previewSet(s.id) },
          mic,
          el('span', { style: 'min-width:0;flex:1' },
            el('span', { style: 'display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis' }, nm),
            bz ? el('span', { class: 'small muted', style: 'display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden' }, bz) : '')
        ));
      }
      voicesets.append(grid);
    }
  }).catch(() => {});

  // ---------- SEKTION 4: EINSTELLUNGEN ----------

  // Vollbild / Install
  const standalone = window.matchMedia && window.matchMedia('(display-mode: standalone)').matches;
  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const installBtn = el('button', {
    class: 'btn primary', onclick: async () => {
      const evt = window.__installEvt;
      if (evt) { evt.prompt(); const r = await evt.userChoice; if (r && r.outcome === 'accepted') { store.state.settings.installed = true; store.save(); rerender(); } }
      else toast(isIOS ? 'iPhone: In Safari → Teilen → „Zum Home-Bildschirm“' : 'Menü → „Zum Startbildschirm hinzufügen“');
    }
  }, icon('i-download'), window.__installEvt ? 'Als App installieren' : isIOS ? 'Zum Home-Bildschirm hinzufügen' : 'Als App installieren');

  // Daten / Import
  const fileInput = el('input', { type: 'file', accept: 'application/json', style: 'display:none' });
  fileInput.addEventListener('change', async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    const text = await f.text();
    const res = importJSON(text, s);
    if (!res.ok) return toast(res.error);
    store.save();
    toast(`Import: ${res.added} Spiele übernommen`);
    rerender();
  });

  // APK als ruhestiger Link (Sekundär zum Install-Button)
  const apkLink = el('a', { href: '/download/dart-app.apk', style: 'display:inline-flex;align-items:center;gap:6px;min-height:44px;color:#c9ab72;font-weight:800;font-size:14px' }, icon('i-download'), 'Android-App laden (APK)');

  // In der DartPro-Android-App (WebView) ist nichts mehr zu installieren
  const inApp = isStore() || /; wv\)/.test(navigator.userAgent) || !!window.DartProNative;
  const installiert = standalone || inApp || store.state.settings.installed;
  card.append(el('div', { class: 'sect-head' }, el('span', { class: 'snr' }, '4'), ' Einstellungen'));
  // KAY 05.12.: Darstellung Hell/Dunkel (umschaltbar, wird gemerkt)
  const themeSeg = el('div', { class: 'theme-seg', role: 'radiogroup', 'aria-label': 'Darstellung' },
    ...[['dark', 'Dunkel', 'i-moon'], ['light', 'Hell', 'i-sun']].map(([t, label, ic]) =>
      el('button', { type: 'button', role: 'radio', 'aria-checked': String(getTheme() === t), class: 'theme-opt' + (getTheme() === t ? ' on' : ''),
        onclick: () => { if (getTheme() === t) return; setTheme(t); themeSeg.querySelectorAll('.theme-opt').forEach(b => { const on = b.dataset.t === t; b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on)); }); },
        'data-t': t }, icon(ic), label)));
  card.append(blockTitel('Darstellung'), themeSeg);
  card.append(el('div', { class: 'sect-head' }, el('span', { class: 'snr' }, '5'), ' App'));
  card.append(el('button', { class: 'btn wide mt', type: 'button',
    onclick: () => { localStorage.removeItem('dartpro-onboarded'); location.hash = '#/home'; } }, 'Einführung nochmal zeigen'));
  card.append(el('div', { class: 'small muted', style: 'margin:6px 0 0' }, 'Zuletzt gesichert: ' + vorX(store.state.lastAutoSyncOk || store.state.lastSyncAt)));
  // App installieren: PWA (Primär) + APK (Sekundär) in einem Block
  card.append(
    ...(inApp ? [] : [blockTitel(installiert ? 'App' : 'Als App installieren')]),
    ...(inApp ? [] : installiert ? [apkLink] : [
      desc('Ohne Browserleiste, wie eine echte App. ' + (isIOS ? 'iPhone: Safari → Teilen → Zum Home-Bildschirm' : 'Installiert DartPro als App (Android/Chrome).')),
      el('div', { class: 'row' }, installBtn),
      el('div', { class: 'small muted', style: 'margin:8px 0 0' }, 'Alternativ:'),
      apkLink
    ])
  );
  // Daten
  card.append(
    blockTitel('Daten'),
    desc(`${s.games.length} Spiele lokal (localStorage)`),
    el('div', { style: 'display:grid;grid-template-columns:auto auto;justify-content:space-between;gap:8px' },
      el('button', { class: 'btn', onclick: () => { download(`dartpro-export-${new Date().toISOString().slice(0, 10)}.json`, exportJSON(s)); } }, icon('i-download'), 'Export (JSON)'),
      el('button', { class: 'btn', onclick: () => fileInput.click() }, icon('i-upload'), 'Import'),
      fileInput,
      el('button', { class: 'btn danger', style: 'grid-column:1/-1;background:rgba(200,16,46,.14) !important;border-color:#c8102e !important;color:#f4b4b4 !important', onclick: () => {
        if (confirm('Wirklich ALLE lokalen Daten löschen?')) {
          localStorage.removeItem('dartpro.v1');
          location.reload();
        }
      } }, 'Alles löschen')
    )
  );
  // Updates
  card.append(
    blockTitel('Updates'),
    el('div', { class: 'row' }, el('button', { class: 'btn ghost', onclick: startManualUpdateCheck }, 'Nach Update suchen'), el('span', { class: 'small', id: 'appversion' }, '')),
    desc('Updates kommen automatisch beim Öffnen.', '8px 0 0')
  );

  fetch('/VERSION', { cache: 'no-store' }).then(r => r.text()).then(v => {
    const n = view.querySelector('#appversion');
    const teile = v.trim().split('.');
    n.textContent = teile.length >= 3 ? `Version ${teile[0]}.${teile[1]} · Build ${teile.slice(2).join('.')}` : 'Version ' + v.trim();
  }).catch(() => {});

  view.append(
    el('p', { class: 'kicker', style: 'padding-top:10px' }, 'Profil & Einstellungen'),
    el('h1', { class: 'serif', style: 'margin:0 0 14px;font-size:30px;color:#f3ecdb' }, 'Einstellungen'),
    card,
    el('p', { class: 'footline', style: 'margin-top:24px' },
      el('a', { href: '#/legal' }, 'Impressum & Datenschutz'),
      el('span', { style: 'margin:0 8px' }, '·'),
      el('a', { href: '#/legal/terms' }, 'Nutzungsbedingungen'))
  );
  if (isStore()) {
    // gemivo-Welt (KAY 10.12.): Ausweis, woher die App kommt. Oeffnet im Browser, nicht in der App.
    view.append(
      el('p', { class: 'footline', style: 'margin-top:8px' },
        el('span', { style: 'opacity:.8' }, 'Eine App aus der'),
        el('a', { href: GEMIVO_WORLD, target: '_blank', rel: 'noopener' }, 'gemivo-Welt'),
        el('span', { style: 'opacity:.8' }, ' · apps aus Lübeck'))
    );
    // Lizenz-Panel: Testwoche-Laenge oder "freigeschaltet" (Bridge liefert den Stand asynchron)
    const panel = el('div', { class: 'panel', style: 'margin-top:12px' });
    view.append(panel);
    licenseState().then(st => {
      panel.append(
        el('div', { style: 'font-weight:800;font-size:15px' }, st.premium ? 'DartPro ist freigeschaltet ✓' : `Testwoche: noch ${st.daysLeft} Tag${st.daysLeft === 1 ? '' : 'e'} von ${TRIAL_DAYS}`),
        el('div', { class: 'small muted', style: 'margin-top:4px' }, st.premium ? 'Einmaliger Kauf, kein Abo.' : 'Danach einmalig freischalten, kein Abo.'),
        ...(st.premium ? [] : [el('button', { class: 'btn wide mt', onclick: () => { location.hash = '#/paywall'; } }, 'Schon jetzt freischalten')]));
    });
  }
}
