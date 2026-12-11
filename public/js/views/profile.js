// Profil & Einstellungen: Profile, Export/Import, Caller-Einstellungen, App-Info.

import { getTheme, setTheme } from '/js/theme.js';
import { addProfile, setActiveProfile, exportJSON, importJSON, MAX_PROFILES } from '/js/core/storage.js';
import { el, icon, toast, download } from '/js/util.js';
import { store, rerender } from '/js/app.js';
import { configureCaller, callerSettings, unlockAudio } from '/js/caller-voice.js';
import { isStore, licenseState, TRIAL_DAYS } from '/js/store.js';
import { startManualUpdateCheck } from '/js/update-manual.js';
import { autoKalibriere, setCal, saveCal, camCalRef, setzeTorch, setzeAnsichtsZoom, leseAnsichtsZoom } from '/js/views/camera.js';
import { L, getLang, setLang, fmtDec } from '/js/core/i18n.js';

const GEMIVO_WORLD = 'https://gemivo.de/store/welt.html';

function vorX(iso) {
  if (!iso) return L('noch nie', 'never');
  const min = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (min < 1) return L('gerade eben', 'just now');
  if (min < 60) return L('vor ' + min + ' Min', min + 'm ago');
  if (min < 1440) return min < 120 ? L('vor 1 Std', '1h ago') : L('vor ' + Math.round(min / 60) + ' Std', Math.round(min / 60) + 'h ago');
  const d = Math.round(min / 1440);
  return L('vor ' + d + ' Tagen', d + (d === 1 ? ' day ago' : ' days ago'));
}

export function renderProfile(view) {
  const s = store.state;
  view.innerHTML = '';
  let secNr = 0;
  const nextNr = () => String(++secNr);
  const card = el('div', { class: 'setup-card', style: 'background:#12211a;border:1px solid #26402f;color:#f3ecdb' });
  const blockTitel = (t) => el('div', { style: 'font-size:14px;font-weight:800;color:#f3ecdb;line-height:1.3;margin:18px 0 6px;border-left:3px solid #c9ab72;padding-left:10px' }, t);
  const desc = (t, m) => el('p', { style: 'font-size:13px;color:#d5dae1;line-height:1.5;margin:' + (m || '0 0 10px') }, t);

  // ---------- SEKTION 1: PROFILE ----------
  const nameInput = el('input', { class: 'input', type: 'text', placeholder: L('Name', 'Name'), maxlength: 24 });
  card.append(
    el('div', { class: 'sect-head first' }, el('span', { class: 'snr' }, nextNr()), ' ' + L('Profile', 'Profiles')),
    desc(L(`${s.profiles.length} von ${MAX_PROFILES} Profilen, Statistiken je Spieler getrennt.`, `${s.profiles.length} of ${MAX_PROFILES} profiles, stats tracked separately per player.`)),
    el('div', { class: 'list' },
      ...(s.profiles.length ? s.profiles.map(p => el('div', { class: 'listitem', style: 'flex-direction:column;align-items:stretch;gap:6px' + (s.activeProfile === p.name ? ';border-color:#c9ab72 !important' : '') },
        el('div', { class: 'row' },
          el('div', { class: 'title grow', style: 'font-size:16px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis' }, p.name),
          s.activeProfile === p.name ? el('span', { class: 'chip on small' }, L('aktiv', 'active')) : ''
        ),
        el('div', { class: 'sub' }, p.accountId ? L('Konto: ', 'Account: ') + (p.accountName || L('verbunden', 'connected')) : L('lokal', 'local'),
          p.friendCode ? [' · ', el('span', { class: 'mono', style: 'color:#c9ab72;font-weight:800' }, 'Code ' + p.friendCode)] : ''),
        s.activeProfile === p.name ? el('div', { style: 'font-size:12.5px;color:#bdbfaa;line-height:1.45' }, L('Aktives Profil, zum Löschen erst ein anderes Profil aktiv setzen.', 'Active profile, switch to another profile first to delete this one.')) : '',
        s.activeProfile !== p.name ? el('div', { class: 'row' },
          el('button', { class: 'btn small', onclick: () => { setActiveProfile(s, p.name); store.save(); rerender(); } }, L('aktiv setzen', 'Set active')),
          el('button', { class: 'btn small danger', style: 'border-color:#a33 !important;color:#e88 !important', onclick: () => {
            if (confirm(L(`Profil „${p.name}“ inkl. Spiele löschen?`, `Delete profile "${p.name}" and all its matches?`))) {
              s.profiles = s.profiles.filter(x => x.name !== p.name);
              s.games = s.games.filter(g => !(g.results || []).some(r => r.player === p.name));
              if (s.activeProfile === p.name) s.activeProfile = s.profiles[0]?.name || null;
              store.save(); rerender();
            }
          } }, L('Löschen', 'Delete'))
        ) : ''
      )) : [el('div', { class: 'listitem' }, el('p', { class: 'muted small', style: 'margin:0' }, L('Noch kein Profil, leg eins an.', 'No profile yet, create one below.')))])
    ),
    el('div', { class: 'row mt' },
      el('div', { class: 'spinput', style: 'flex:1 1 130px;min-width:0;--pc:transparent;padding-left:12px' }, nameInput),
      el('button', { class: 'btn', onclick: () => {
        const res = addProfile(s, nameInput.value);
        if (!res.ok) return toast(res.error);
        nameInput.value = '';
        store.save(); rerender();
      } }, icon('i-plus'), L('Profil anlegen', 'Add Profile'))
    )
  );

  // ---------- SEKTION 2: KAMERA-KALIBRIERUNG (nur Friends) ----------
  function kameraSektion() {
    const host = el('div', { id: 'profilkamera' });
    const status = el('div', { class: 'small', id: 'kamerastatus', style: 'font-weight:700;color:' + (store.state.settings.cameraCal ? '#f3ecdb' : '#c9ab72') }, store.state.settings.cameraCal ? L('✓ kalibriert', '✓ calibrated') : L('noch nicht kalibriert', 'not calibrated yet'));
    const videoHost = el('div', { style: 'display:none;margin-top:8px;position:relative' });
    let phase = 'idle';
    const kalibBtn = el('button', { class: 'btn primary wide mt' }, L('① Kalibrieren', '① Calibrate'));
    const startBtn = el('button', { class: 'btn wide mt' }, L('Kamera anzeigen', 'Show Camera'));
    startBtn.onclick = async () => {
      const v = el('video', { autoplay: '', playsinline: '', muted: '', style: 'width:100%;max-height:40vh;object-fit:contain;background:#000;border-radius:12px;display:block' });
      videoHost.innerHTML = '';
      videoHost.append(v);
      videoHost.style.display = '';
      kalibBtn.style.display = '';
      status.textContent = L('starte Kamera…', 'starting camera…');
      window.__profilStream = null;
      try {
        window.__profilStream = await Promise.race([
          navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false }),
          new Promise((_, rej) => setTimeout(() => rej(new Error(L('zu lange', 'timeout'))), 7000))
        ]);
        v.srcObject = window.__profilStream;
        await v.play().catch(() => {});
        status.textContent = v.videoWidth ? L('Kamera läuft (' + v.videoWidth + 'px)', 'Camera active (' + v.videoWidth + 'px)') : L('warte auf Bild…', 'waiting for video…');
        try {
          const gespeichert = localStorage.getItem('dartpro.camera.lenslabel');
          if (gespeichert) {
            const devs = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'videoinput');
            const treffer = devs.find(d => d.label === gespeichert);
            if (treffer) {
              const ws2 = await Promise.race([
                navigator.mediaDevices.getUserMedia({ video: { deviceId: { exact: treffer.deviceId } }, audio: false }),
                new Promise((_, rej) => setTimeout(() => rej(new Error('lens-timeout')), 5000))
              ]);
              window.__profilStream.getTracks().forEach(t => t.stop());
              window.__profilStream = ws2;
              v.srcObject = ws2;
              await v.play().catch(() => {});
              status.textContent = L('Weitwinkel aktiv (' + v.videoWidth + 'px)', 'Wide-angle active (' + v.videoWidth + 'px)');
            }
          }
        } catch (e) { /* Standard bleibt */ }
      } catch (e) {
        status.textContent = L('FEHLER: ', 'ERROR: ') + e.message;
      }
      const zoomLabel = el('span', { class: 'small muted', style: 'float:right' }, fmtDec('1.0') + 'x');
      const zoom = el('input', { type: 'range', min: 30, max: 500, value: 100, step: 5, style: 'width:100%;margin:8px 0 0' });
      zoom.oninput = () => { setzeAnsichtsZoom(v, zoom.value / 100); zoomLabel.textContent = fmtDec((zoom.value / 100).toFixed(1)) + 'x'; };
      videoHost.append(el('div', {}, zoomLabel), zoom);
      v.onclick = async (ev) => {
        if (phase !== 'kalib-bull' && phase !== 'kalib-rand') return;
        const rect = v.getBoundingClientRect();
        const zoom = leseAnsichtsZoom(v);
        const lx = (ev.clientX - rect.left) / zoom, ly = (ev.clientY - rect.top) / zoom;
        const sc = Math.min(v.offsetWidth / (v.videoWidth || v.offsetWidth), v.offsetHeight / (v.videoHeight || v.offsetHeight));
        const px = (lx - (v.offsetWidth - (v.videoWidth || v.offsetWidth) * sc) / 2) / sc;
        const py = (ly - (v.offsetHeight - (v.videoHeight || v.videoHeight) * sc) / 2) / sc;
        const c = camCalRef() || { cx: 0, cy: 0, r: 100 };
        if (phase === 'kalib-bull') { c.cx = px; c.cy = py; c.r = c.r || 100; setCal(c); phase = 'kalib-rand'; status.textContent = L('Jetzt UNTERE äußere Doppelkante antippen', 'Now tap the BOTTOM outer double wire'); }
        else { c.r = Math.abs(py - c.cy); setCal(c); saveCal(); phase = 'idle'; status.textContent = L('✓ Manuell kalibriert (R=' + Math.round(c.r) + 'px)', '✓ Manually calibrated (R=' + Math.round(c.r) + 'px)'); kalibBtn.textContent = L('Neu kalibrieren', 'Recalibrate'); }
      };
    };
    kalibBtn.style.display = 'none';
    let torchAn = false;
    const torchBtn = el('button', { class: 'btn wide mt', style: 'display:none' }, icon('i-bolt'), L(' Blitz an (Scheibe beleuchten)', ' Torch on (light board)'));
    torchBtn.style.display = '';
    torchBtn.onclick = async () => {
      const t = window.__profilStream?.getVideoTracks?.()[0];
      if (!t) return;
      torchAn = !torchAn;
      const ok = await setzeTorch(t, torchAn);
      torchBtn.innerHTML = ok ? `<svg class="ic"><use href="#i-bolt"></use></svg> ${torchAn ? L('Blitz aus', 'Torch off') : L('Blitz an', 'Torch on')}` : L('Blitz nicht verfügbar', 'Torch unavailable');
      if (!ok) torchAn = false;
    };
    kalibBtn.onclick = async () => {
      const v2 = videoHost.querySelector('video');
      if (!v2 || !v2.videoWidth) { kalibBtn.textContent = L('Erst Kamera anzeigen!', 'Show camera first!'); return; }
      kalibBtn.disabled = true;
      const erg = await autoKalibriere(v2, (p, gute) => {
        kalibBtn.textContent = L('Kalibriere… ', 'Calibrating… ') + p + ' %';
        status.textContent = L('Kalibriere… ', 'Calibrating… ') + p + ' % (' + gute + L('/5 Frames erkannt)', '/5 frames detected)');
      });
      kalibBtn.disabled = false;
      if (erg) {
        setCal(erg); saveCal();
        kalibBtn.textContent = L('Neu kalibrieren', 'Recalibrate');
        status.textContent = L('✓ Automatisch kalibriert (' + Math.round(erg.r) + 'px Radius): Mitte ' + Math.round(erg.cx) + '/' + Math.round(erg.cy), '✓ Auto-calibrated (' + Math.round(erg.r) + 'px radius): center ' + Math.round(erg.cx) + '/' + Math.round(erg.cy));
      } else {
        phase = 'kalib-bull';
        kalibBtn.textContent = L('Auto fehlgeschlagen - tippe aufs BULL', 'Auto failed, tap the BULL');
        status.textContent = L('Automatik fand nichts (zu dunkel). TIPPE: 1. Bull-Mitte  2. untere Doppelkante', 'Auto detection failed (too dark). TAP: 1. Bull center  2. bottom double wire');
      }
    };
    host.append(status, startBtn, videoHost, torchBtn, kalibBtn,
      el('p', { class: 'small muted', style: 'margin:10px 0 0' }, L('Handy vor die Scheibe, Kalibrieren drücken. Bei Dunkelheit: Bull und untere Doppelkante antippen.', 'Point phone at the board and tap Calibrate. In low light: tap the Bull and bottom double wire.')));
    return host;
  }
  if (!isStore()) card.append(
    el('div', { class: 'sect-head' }, el('span', { class: 'snr' }, nextNr()), ' ' + L('Kamera-Kalibrierung', 'Camera Calibration')),
    kameraSektion(),
    el('a', { href: '#/camera', style: 'display:inline-block;margin-top:10px;font-size:13px' }, L('Kamera-Assistent', 'Camera Wizard'))
  );

  // ---------- CALLER ----------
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
    voiceSelect.append(el('option', { value: '' }, L('Automatisch (Beste Gerätestimme)', 'Automatic (Best device voice)')));
    vs.forEach(v => voiceSelect.append(el('option', { value: v.voiceURI, selected: caller.voiceURI === v.voiceURI ? '' : null }, `${v.name} (${v.lang})`)));
  }
  fillVoices();
  if ('speechSynthesis' in window) speechSynthesis.onvoiceschanged = fillVoices;

  const voicesets = el('div', { id: 'voicesets' }, el('p', { class: 'muted small', style: 'margin:8px 0' }, L('Stimm-Sets werden geladen…', 'Loading voice packs…')));
  const tempoLabel = el('span', {}, L('Tempo: ', 'Speed: ') + fmtDec((caller.rate ?? 1).toFixed(2)) + '×');
  card.append(
    el('div', { class: 'sect-head' }, el('span', { class: 'snr' }, nextNr()), ' Caller'),
    desc(L('Echte Studio-Stimme für Punkte, Checkouts und 180er.', 'Studio announcer voice for visit scores, checkouts, and 180s.')),
    el('div', { class: 'list' },
      tgl('enabled', L('Caller aktiv', 'Caller active'), L('Punkte und Momente nach jeder Aufnahme, wie im TV', 'Announces scores and highlights after every visit like on TV')),
      tgl('checkout', L('Checkout-Ansage', 'Checkout calls'), L('„Double twenty for the match“ / Route ab Rest 170', 'Calls finish routes and "for the match" from 170 down')),
      tgl('dartCalls', L('Wurfpunkte je Dart', 'Per-dart calls'), L('„Treble twenty“, 180 mit Schmackes', '"Treble twenty", 180 with punch')),
      tgl('applause', L('Applaus bei Game Shot', 'Crowd applause on Game Shot'), L('Publikums-Beifall wie im TV (Mixkit CC0)', 'TV-style crowd cheer (Mixkit CC0)'))
    ),
    voicesets,
    el('div', { class: 'row mt' },
      [['en', L('Englisch', 'English')], ['de', L('Deutsch', 'German')]].map(([v, l]) => el('button', {
        class: 'chip long' + (caller.lang === v ? ' on' : ''), style: 'flex:1 1 calc(50% - 8px) !important', onclick: (e) => {
          caller.lang = v; configureCaller(caller); store.save();
          [...e.currentTarget.parentNode.children].forEach(c => c.classList.remove('on'));
          e.currentTarget.classList.add('on'); fillVoices();
        }
      }, l))),
    el('label', { class: 'field', style: 'display:flex;flex-direction:column;gap:4px;margin-top:12px' }, el('span', {}, L('Gerätstimme (nur bei Set „Gerätstimme“)', 'Device voice (only when "Device Voice" is selected)')), voiceSelect),
    el('label', { class: 'field', style: 'display:flex;flex-direction:column;gap:6px;margin-top:12px' }, tempoLabel,
      el('input', {
        type: 'range', min: '0.8', max: '1.4', step: '0.05', value: caller.rate ?? 1, style: 'width:100%;accent-color:#c9ab72',
        oninput: (e) => { tempoLabel.textContent = L('Tempo: ', 'Speed: ') + fmtDec((parseFloat(e.target.value) || 1).toFixed(2)) + '×'; },
        onchange: (e) => { caller.rate = Math.min(1.4, Math.max(.8, parseFloat(e.target.value) || 1)); configureCaller(caller); store.save(); }
      })),
    el('div', { class: 'row mt' },
      el('button', { class: 'btn wide', style: 'border-color:#c9ab72 !important', onclick: () => {
        unlockAudio();
        import('/js/caller-voice.js').then(m => { m.clearQueue(); m.callVisitEnd(170, { forMatch: true }); });
      } }, icon('i-mic'), L('Caller testen (Rest 170)', 'Test Caller (170 Finish)')))
  );

  // Stimm-Sets dynamisch aus Manifest
  import('/js/caller-voice.js').then(async m => {
    const mf = await m.loadCallerManifest();
    voicesets.innerHTML = '';
    const full = (mf.sets || []).filter(s => s.full !== false);
    const previews = (mf.sets || []).filter(s => s.full === false);
    const voll = el('div', { class: 'list' });
    voicesets.append(blockTitel(L('Stimme', 'Voice')), voll);
    for (const s of full) {
      const tags = [s.complete === false ? L('läuft noch ein', 'loading') : '', s.provider === 'elevenlabs' ? 'Premium' : ''].filter(Boolean).join(' · ');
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
        el('button', { class: 'chip', style: 'align-self:stretch', onclick: () => m.previewSet(s.id) }, L('Anhören', 'Preview'))
      ));
    }
    if (previews.length) {
      voicesets.append(blockTitel(L('Weitere Stimmen (Vorschau)', 'More Voices (Preview)')));
      voicesets.append(el('p', { class: 'small muted', style: 'margin:0 0 8px' }, L('Antippen zum Anhören.', 'Tap to preview.')));
      const grid = el('div', { style: 'display:grid;grid-template-columns:1fr 1fr;grid-auto-rows:1fr;gap:8px' });
      for (const s of previews) {
        const txt = String(s.label || '').replace(/^Vorschau:\s*/, '');
        const sp = txt.search(/ - |\s\(/);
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

  // ---------- EINSTELLUNGEN ----------
  const standalone = window.matchMedia && window.matchMedia('(display-mode: standalone)').matches;
  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const installBtn = el('button', {
    class: 'btn primary', onclick: async () => {
      const evt = window.__installEvt;
      if (evt) { evt.prompt(); const r = await evt.userChoice; if (r && r.outcome === 'accepted') { store.state.settings.installed = true; store.save(); rerender(); } }
      else toast(isIOS ? L('iPhone: In Safari → Teilen → „Zum Home-Bildschirm“', 'iPhone: Safari → Share → "Add to Home Screen"') : L('Menü → „Zum Startbildschirm hinzufügen“', 'Menu → "Add to Home Screen"'));
    }
  }, icon('i-download'), window.__installEvt ? L('Als App installieren', 'Install App') : isIOS ? L('Zum Home-Bildschirm hinzufügen', 'Add to Home Screen') : L('Als App installieren', 'Install App'));

  const fileInput = el('input', { type: 'file', accept: 'application/json', style: 'display:none' });
  fileInput.addEventListener('change', async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    const text = await f.text();
    const res = importJSON(text, s);
    if (!res.ok) return toast(res.error);
    store.save();
    toast(L(`Import: ${res.added} Spiele übernommen`, `Imported ${res.added} matches`));
    rerender();
  });

  const apkLink = el('a', { href: '/download/dart-app.apk', style: 'display:inline-flex;align-items:center;gap:6px;min-height:44px;color:#c9ab72;font-weight:800;font-size:14px' }, icon('i-download'), L('Android-App laden (APK)', 'Download Android App (APK)'));

  const inApp = isStore() || /; wv\)/.test(navigator.userAgent) || !!window.DartProNative;
  const installiert = standalone || inApp || store.state.settings.installed;
  card.append(el('div', { class: 'sect-head' }, el('span', { class: 'snr' }, nextNr()), ' ' + L('Einstellungen', 'Settings')));

  // Theme
  const themeSeg = el('div', { class: 'theme-seg', role: 'radiogroup', 'aria-label': L('Darstellung', 'Appearance') },
    ...[['dark', L('Dunkel', 'Dark'), 'i-moon'], ['light', L('Hell', 'Light'), 'i-sun']].map(([t, label, ic]) =>
      el('button', { type: 'button', role: 'radio', 'aria-checked': String(getTheme() === t), class: 'theme-opt' + (getTheme() === t ? ' on' : ''),
        onclick: () => { if (getTheme() === t) return; setTheme(t); themeSeg.querySelectorAll('.theme-opt').forEach(b => { const on = b.dataset.t === t; b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on)); }); },
        'data-t': t }, icon(ic), label)));
  card.append(blockTitel(L('Darstellung', 'Appearance')), themeSeg);

  // Language switcher
  const curLang = getLang();
  const langSeg = el('div', { class: 'theme-seg', role: 'radiogroup', 'aria-label': L('Sprache', 'Language') },
    ...[['en', 'English'], ['de', 'Deutsch']].map(([code, label]) =>
      el('button', { type: 'button', role: 'radio', 'aria-checked': String(curLang === code), class: 'theme-opt' + (curLang === code ? ' on' : ''),
        onclick: () => { if (getLang() === code) return; setLang(code); rerender(); } }, label)));
  card.append(blockTitel(L('Sprache', 'Language')), langSeg);

  card.append(el('div', { class: 'sect-head' }, el('span', { class: 'snr' }, nextNr()), ' App'));
  card.append(el('button', { class: 'btn wide mt', type: 'button',
    onclick: () => { localStorage.removeItem('dartpro-onboarded'); location.hash = '#/home'; } }, L('Einführung nochmal zeigen', 'Show Intro Again')));
  if (!isStore()) {
    card.append(el('div', { class: 'small muted', style: 'margin:6px 0 0' }, L('Zuletzt gesichert: ', 'Last backup: ') + vorX(store.state.lastAutoSyncOk || store.state.lastSyncAt)));
  }

  card.append(
    ...(inApp ? [] : [blockTitel(installiert ? 'App' : L('Als App installieren', 'Install App'))]),
    ...(inApp ? [] : installiert ? [apkLink] : [
      desc(L('Ohne Browserleiste, wie eine echte App. ', 'Full-screen like a native app. ') + (isIOS ? L('iPhone: Safari → Teilen → Zum Home-Bildschirm', 'iPhone: Safari → Share → Add to Home Screen') : L('Installiert DartPro als App (Android/Chrome).', 'Installs DartPro on Android/Chrome.'))),
      el('div', { class: 'row' }, installBtn),
      el('div', { class: 'small muted', style: 'margin:8px 0 0' }, L('Alternativ:', 'Alternative:')),
      apkLink
    ])
  );

  // Daten
  card.append(
    blockTitel(L('Daten', 'Data')),
    desc(L(`${s.games.length} Spiele lokal (localStorage)`, `${s.games.length} matches stored locally on this device`)),
    el('div', { style: 'display:grid;grid-template-columns:auto auto;justify-content:space-between;gap:8px' },
      el('button', { class: 'btn', onclick: () => { download(`dartpro-export-${new Date().toISOString().slice(0, 10)}.json`, exportJSON(s)); } }, icon('i-download'), L('Export (JSON)', 'Export (JSON)')),
      el('button', { class: 'btn', onclick: () => fileInput.click() }, icon('i-upload'), L('Import', 'Import')),
      fileInput,
      el('button', { class: 'btn danger', style: 'grid-column:1/-1;background:rgba(200,16,46,.14) !important;border-color:#c8102e !important;color:#f4b4b4 !important', onclick: () => {
        if (confirm(L('Wirklich ALLE lokalen Daten löschen?', 'Really delete ALL local data?'))) {
          localStorage.removeItem('dartpro.v1');
          location.reload();
        }
      } }, L('Alles löschen', 'Delete All Data'))
    )
  );

  // Updates
  card.append(
    blockTitel('Updates'),
    el('div', { class: 'row' }, el('button', { class: 'btn ghost', onclick: startManualUpdateCheck }, L('Nach Update suchen', 'Check for Updates')), el('span', { class: 'small', id: 'appversion' }, '')),
    desc(L('Updates kommen automatisch beim Öffnen.', 'Updates load automatically on launch.'), '8px 0 0')
  );

  fetch('/VERSION', { cache: 'no-store' }).then(r => r.text()).then(v => {
    const n = view.querySelector('#appversion');
    if (!n) return;
    const teile = v.trim().split('.');
    n.textContent = teile.length >= 3 ? `Version ${teile[0]}.${teile[1]} · Build ${teile.slice(2).join('.')}` : 'Version ' + v.trim();
  }).catch(() => {});

  view.append(
    el('p', { class: 'kicker', style: 'padding-top:10px' }, L('Profil & Einstellungen', 'Profile & Settings')),
    el('h1', { class: 'serif', style: 'margin:0 0 14px;font-size:30px;color:#f3ecdb' }, L('Einstellungen', 'Settings')),
    card,
    el('p', { class: 'footline', style: 'margin-top:24px' },
      el('a', { href: '#/legal' }, L('Impressum & Datenschutz', 'Legal & Privacy')),
      el('span', { style: 'margin:0 8px' }, '·'),
      el('a', { href: '#/legal/terms' }, L('Nutzungsbedingungen', 'Terms of Use')))
  );
  if (isStore()) {
    view.append(
      el('p', { class: 'footline', style: 'margin-top:8px' },
        el('span', { style: 'opacity:.8' }, L('Eine App aus der', 'An app from')),
        el('a', { href: GEMIVO_WORLD, target: '_blank', rel: 'noopener' }, L('gemivo-Welt', 'gemivo')),
        el('span', { style: 'opacity:.8' }, L(' · apps aus Lübeck', ' · made in Germany')))
    );
    const panel = el('div', { class: 'panel', style: 'margin-top:12px' });
    view.append(panel);
    licenseState().then(st => {
      panel.append(
        el('div', { style: 'font-weight:800;font-size:15px' }, st.premium
          ? L('DartPro ist freigeschaltet ✓', 'DartPro unlocked ✓')
          : L(`Testwoche: noch ${st.daysLeft} Tag${st.daysLeft === 1 ? '' : 'e'} von ${TRIAL_DAYS}`, `Free trial: ${st.daysLeft} of ${TRIAL_DAYS} ${st.daysLeft === 1 ? 'day' : 'days'} left`)),
        el('div', { class: 'small muted', style: 'margin-top:4px' }, st.premium
          ? L('Alle Funktionen freigeschaltet, kein Abo.', 'All features unlocked, no subscription.')
          : L('Danach einmalig freischalten, kein Abo.', 'One-time unlock afterwards, no subscription.')),
        ...(st.premium ? [] : [el('button', { class: 'btn wide mt', onclick: () => { location.hash = '#/paywall'; } }, L('Schon jetzt freischalten', 'Unlock Now'))]));
    });
  }
}
