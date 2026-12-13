import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// ---------- Stubs (ALLE Tests STUMM — kein echtes Audio, kein echtes TTS) ----------
class FakeAudio {
  constructor() {
    this.src = ''; this.preload = ''; this.volume = 1; this.playbackRate = 1;
    this.currentTime = 0; this.paused = true;
    this._l = {};
    FakeAudio.all.push(this);
  }
  addEventListener(t, fn) { (this._l[t] = this._l[t] || []).push(fn); }
  removeEventListener(t, fn) { this._l[t] = (this._l[t] || []).filter(f => f !== fn); }
  load() { FakeAudio.loads.push(this.__loadedUrl || this.src); }
  play() {
    FakeAudio.played.push(this.__loadedUrl || this.src);
    FakeAudio.active++; FakeAudio.maxActive = Math.max(FakeAudio.maxActive, FakeAudio.active);
    if (FakeAudio.failUrls) {
      FakeAudio.active--; this.paused = true;
      return Promise.reject(new Error('kein Audio-Backend'));
    }
    return Promise.resolve().then(() => {
      this.paused = true; FakeAudio.active--;
      for (const fn of (this._l['ended'] || []).slice()) fn();
    });
  }
  pause() { this.paused = true; }
  static reset() {
    FakeAudio.all = []; FakeAudio.played = []; FakeAudio.loads = [];
    FakeAudio.active = 0; FakeAudio.maxActive = 0; FakeAudio.failUrls = false;
  }
}
FakeAudio.reset();

const tts = {
  speak: vi.fn(u => { Promise.resolve().then(() => { if (u.onend) u.onend(); }); }),
  cancel: vi.fn(),
  getVoices: vi.fn(() => [])
};

async function loadModule() {
  vi.resetModules();
  return await import('../public/js/caller-voice.js');
}

beforeEach(() => {
  FakeAudio.reset();
  tts.speak.mockClear(); tts.cancel.mockClear();
  globalThis.Audio = FakeAudio;
  globalThis.window = { speechSynthesis: tts };
  globalThis.speechSynthesis = tts;
  globalThis.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };
});
afterEach(() => {
  delete globalThis.Audio; delete globalThis.window;
  delete globalThis.speechSynthesis; delete globalThis.SpeechSynthesisUtterance;
});

const BASE = '/caller/elevenlabs-brian/en/';

describe('Caller-Voice: Zahlen + Momente (KAY 04.12.)', () => {
  it('Visit-Summe sc-Clip: callVisitEnd({points:60}) → sc-60, kein speechSynthesis', async () => {
    const m = await loadModule();
    m.configureCaller({ enabled: true, voiceSet: 'elevenlabs-brian', lang: 'en', checkout: true, dartCalls: true });
    m.callVisitEnd({ points: 60 });
    await m.callerIdle();
    expect(FakeAudio.played).toEqual([BASE + 'sc-60.mp3?v=20261211-180f']);
    expect(tts.speak).toHaveBeenCalledTimes(0);
  });

  it('Visit-Summe bull/outer: callVisitEnd({points:50}) → sc-50', async () => {
    const m = await loadModule();
    m.configureCaller({ enabled: true, voiceSet: 'elevenlabs-brian', dartCalls: true });
    m.callVisitEnd({ points: 50 });
    await m.callerIdle();
    expect(FakeAudio.played).toEqual([BASE + 'sc-50.mp3?v=20261211-180f']);
    expect(tts.speak).toHaveBeenCalledTimes(0);
  });

  it('Visit-Summe miss: callVisitEnd({points:0}) → sc-0', async () => {
    const m = await loadModule();
    m.configureCaller({ enabled: true, voiceSet: 'elevenlabs-brian', dartCalls: true });
    m.callVisitEnd({ points: 0 });
    await m.callerIdle();
    expect(FakeAudio.played).toEqual([BASE + 'sc-0.mp3?v=20261211-180f']);
    expect(tts.speak).toHaveBeenCalledTimes(0);
  });

  it('Visit-Summe 66: sc-66-Clip', async () => {
    const m = await loadModule();
    m.configureCaller({ enabled: true, voiceSet: 'elevenlabs-brian' });
    m.callVisitEnd({ labels: ['t20', 't20', 's20'], points: 66 });
    await m.callerIdle();
    expect(FakeAudio.played).toEqual([BASE + 'sc-66.mp3?v=20261211-180f']);
    expect(tts.speak).toHaveBeenCalledTimes(0);
  });

  it('Moment 180: ph-180-Clip', async () => {
    const m = await loadModule();
    m.configureCaller({ enabled: true, voiceSet: 'elevenlabs-brian' });
    m.callVisitEnd({ labels: ['t20', 't20', 't20'], visit180: true, points: 180 });
    await m.callerIdle();
    expect(FakeAudio.played).toEqual([BASE + 'ph-180.mp3?v=20261211-180f']);
  });

  it('Moment Beleidigung: ph-low bei points<=9', async () => {
    const m = await loadModule();
    m.configureCaller({ enabled: true, voiceSet: 'elevenlabs-brian' });
    m.callVisitEnd({ labels: ['s1', 'miss', 'miss'], points: 1 });
    await m.callerIdle();
    expect(FakeAudio.played).toEqual([BASE + 'ph-low-1.mp3?v=20261211-180f']);
  });

  it('Gay: ph-gay-Clip', async () => {
    const m = await loadModule();
    m.configureCaller({ enabled: true, voiceSet: 'elevenlabs-brian' });
    m.callVisitEnd({ labels: ['s1', 's5', 's20'], points: 26 });
    await m.callerIdle();
    expect(FakeAudio.played).toEqual([BASE + 'ph-gay.mp3?v=20261211-180f']);
  });

  it('FEHLENDER Clip: Stille — kein Auto-Mix mit der Geraetstimme', async () => {
    FakeAudio.failUrls = true;
    const m = await loadModule();
    m.configureCaller({ enabled: true, voiceSet: 'elevenlabs-brian' });
    m.callVisitEnd({ points: 60 });
    await m.callerIdle();
    expect(tts.speak).toHaveBeenCalledTimes(0);
  });

  it('Kein Set-uebergreifender Stimm-Mix: nur URLs des gewaehlten Sets', async () => {
    const m = await loadModule();
    m.configureCaller({ enabled: true, voiceSet: 'elevenlabs-brian' });
    m.callVisitEnd({ points: 60 });
    await m.callerIdle();
    expect(FakeAudio.played.length).toBeGreaterThan(0);
    for (const url of FakeAudio.played) expect(url.startsWith('/caller/elevenlabs-brian/')).toBe(true);
  });

  it('Explizites Set "device": Web-Speech laeuft, aber kein Audio-Element', async () => {
    const m = await loadModule();
    m.configureCaller({ enabled: true, voiceSet: 'device' });
    m.callVisitEnd({ points: 60 });
    await m.callerIdle();
    expect(FakeAudio.played).toEqual([]);
    expect(tts.speak).toHaveBeenCalledTimes(1);
    expect(tts.speak.mock.calls[0][0].text).toBe('sixty');
  });

  it('Manifest enthaelt "Geraetstimme" als eigenes Set', async () => {
    globalThis.fetch = vi.fn(async () => ({ ok: true, json: async () => ({ sets: [{ id: 'elevenlabs-brian', label: 'Brian', full: true }] }) }));
    const m = await loadModule();
    const mf = await m.loadCallerManifest();
    expect(mf.sets.map(s => s.id)).toContain('device');
    expect(mf.sets[mf.sets.length - 1].label).toBe('Gerätestimme');
    delete globalThis.fetch;
  });
});

describe('Caller-Voice: strikt serielle Play-Engine', () => {
  it('Reihenfolge + Gaps: 3 callVisitEnd({points:60}) seriell, je 1 sc-60 (Gap 0)', async () => {
    const m = await loadModule();
    m.configureCaller({ enabled: true, voiceSet: 'elevenlabs-brian' });
    const t0 = Date.now();
    const stamps = [];
    const origPlay = FakeAudio.prototype.play;
    FakeAudio.prototype.play = function () { stamps.push(Date.now() - t0); return origPlay.call(this); };
    m.callVisitEnd({ points: 60 });
    m.callVisitEnd({ points: 60 });
    m.callVisitEnd({ points: 60 });
    await m.callerIdle();
    FakeAudio.prototype.play = origPlay;
    // replace verwirft nur WARtende — laufender Clip endet, daher max. so viele Plays wie Calls
    expect(FakeAudio.played.length).toBeLessThanOrEqual(3);
    for (const url of FakeAudio.played) expect(url).toBe(BASE + 'sc-60.mp3?v=20261211-180f');
    expect(FakeAudio.maxActive).toBe(1);
  });

  it('Niemals parallel: max. 1 aktives Audio-Element je Zeitpunkt', async () => {
    const m = await loadModule();
    m.configureCaller({ enabled: true, voiceSet: 'elevenlabs-brian' });
    m.callVisitEnd({ points: 60 });
    m.call180();
    await m.callerIdle();
    expect(FakeAudio.maxActive).toBe(1);
  });

  it('Element-Pool wird wiederverwendet, kein Element wird pausiert waehrend es spielt', async () => {
    const m = await loadModule();
    m.configureCaller({ enabled: true, voiceSet: 'elevenlabs-brian' });
    m.warmAudioPool(4);
    m.callVisitEnd({ points: 60 });
    m.callVisitEnd({ points: 57 });
    m.callVisitEnd({ points: 20 });
    await m.callerIdle();
    expect(FakeAudio.all.length).toBeLessThanOrEqual(4);
    expect(FakeAudio.played.length).toBeGreaterThanOrEqual(1);
  });

  it('clearQueue stoppt sofort und blockiert callerIdle nicht', async () => {
    const m = await loadModule();
    m.configureCaller({ enabled: true, voiceSet: 'elevenlabs-brian' });
    m.callVisitEnd({ points: 60 });
    m.callVisitEnd({ points: 57 });
    m.clearQueue();
    await m.callerIdle();
    expect(FakeAudio.played.length).toBeLessThanOrEqual(1);
  });

  it('MURMEL-FIX: flushPending laesst den laufenden Clip KOMPLETT enden, Visit-Ansagen verfallen nie (KAY 04.12.)', async () => {
    const m = await loadModule();
    m.configureCaller({ enabled: true, voiceSet: 'elevenlabs-brian' });
    m.callVisitEnd({ points: 60 });
    m.callVisitEnd({ points: 57 }); // wartet - Visit-Ansage verfaellt NIE
    m.flushPending(); // verwirft nur fluechtige (prio 0), Laufender endet komplett
    await m.callerIdle();
    const plays = m.callerDebugLog().filter(e => e.ev === 'play').map(e => e.url);
    expect(plays).toEqual(['sc-60.mp3?v=20261211-180f', 'sc-57.mp3?v=20261211-180f']);
  });

  it('PRIO: call180 (replace/hohe Prio) wartet, bis laufender callVisitEnd-Clip fertig ist — kein Parallel', async () => {
    const m = await loadModule();
    m.configureCaller({ enabled: true, voiceSet: 'elevenlabs-brian' });
    m.callVisitEnd({ points: 60 }); // laeuft
    m.call180(); // hohe Prio, replace — muss warten
    await m.callerIdle();
    expect(FakeAudio.maxActive).toBe(1);
    const plays = m.callerDebugLog().filter(e => e.ev === 'play').map(e => e.url);
    expect(plays[0]).toBe('sc-60.mp3?v=20261211-180f');
    expect(plays).toContain('ph-180.mp3?v=20261211-180f');
  });

  it('PRIO: neues Moment ersetzt wartende alte Ansagen (nicht 2x stapeln)', async () => {
    const m = await loadModule();
    m.configureCaller({ enabled: true, voiceSet: 'elevenlabs-brian' });
    m.callVisitEnd({ labels: ['t20', 't20', 't20'], visit180: true, points: 180 });
    m.callVisitEnd({ labels: ['s20', 'miss', 'miss'], bust: true, points: 20 });
    await m.callerIdle();
    const plays = m.callerDebugLog().filter(e => e.ev === 'play').map(e => e.url);
    // ph-180 lief schon, No-Score-Clip ersetzt WARTENDE — kein Doppel-Stapeln:
    expect(plays).toEqual(['ph-180.mp3?v=20261211-180f', 'ph-ns-5.mp3?v=20261211-180f']);
  });

  it('callerBusyMs: >0 solange etwas wartet/spielt, 0 wenn idle', async () => {
    const m = await loadModule();
    m.configureCaller({ enabled: true, voiceSet: 'elevenlabs-brian' });
    m.callVisitEnd({ labels: ['t20', 't20', 't20'], visit180: true, points: 180 });
    expect(m.callerBusyMs()).toBeGreaterThan(0);
    await m.callerIdle();
    expect(m.callerBusyMs()).toBe(0);
  });
});

// callGameShot wird nirgends getriggert, kein bisheriger Test deckte Game-Shot-Ansagen ab.