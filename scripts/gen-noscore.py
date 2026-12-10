#!/usr/bin/env python3
"""KAY 10.12.: No-Score-Clips statt 'BUST!' + Store-Mock-Sprueche (Brian EN + DE).
Laedt die Texte aus der generierten Satzliste (src/caller-texts.js), damit Clip == App-Text.
Danach loudnorm (Kays Regel: Stimme immer klar).
Aufruf (am gemivo-Server): gen-noscore.py /tmp/caller-sentences.json [muster,...] [set_id ...]"""
import fnmatch, json, os, subprocess, sys, time, urllib.request

key = open("/root/.elevenlabs-key").read().strip()
VOICES = {"elevenlabs-brian": "nPczCjzI2devNBz1zQrb"}
BASE = "/var/www/dart-app-caller"
PATTERNS = (sys.argv[2] if len(sys.argv) > 2 else "ph-ns-*,ph-din2,ph-mock-*").split(",")
SETS = sys.argv[3:] or ["elevenlabs-brian"]
sent = json.load(open(sys.argv[1]))

def gain_db(path):
    """Ziel -16 LUFS, gemessen mit ebur128 (Integral). Max +12 dB Schutz."""
    out = subprocess.run(["ffmpeg", "-i", path, "-af", "ebur128=framelog=quiet", "-f", "null", "-"],
                         capture_output=True, text=True).stderr
    line = [l for l in out.splitlines() if l.strip().startswith("I:")][-1]
    lufs = float(line.split("I:")[1].split("LUFS")[0])
    return min(12.0, round(-16.0 - lufs, 1))


for SET in SETS:
    langs = ["en", "de"]
    todo = {k: v for k, v in sent.items()
            if k.split("/", 1)[0] in langs and any(fnmatch.fnmatch(k.split("/", 1)[1], p) for p in PATTERNS)}
    ok = fail = 0
    for k, text in todo.items():
        lang, clip = k.split("/", 1)
        d = os.path.join(BASE, SET, lang)
        os.makedirs(d, exist_ok=True)
        path = os.path.join(d, clip + ".mp3")
        # FORCE=1: neu erzeugen (10.12. zweite Runde: geschauspielert -> gesprochen, wie alle Brian-Clips)
        if os.environ.get("FORCE") == "1" and os.path.exists(path):
            os.rename(path, path + ".alt")
        if os.path.exists(path) and os.path.getsize(path) > 800:
            ok += 1
            continue
        body = json.dumps({"text": text, "model_id": "eleven_multilingual_v2", "language_code": lang, "voice_settings": {
            "stability": 0.55, "similarity_boost": 0.8, "style": 0.15, "speaker_boost": True}}).encode()
        req = urllib.request.Request(
            "https://api.elevenlabs.io/v1/text-to-speech/{}?output_format=mp3_44100_128".format(VOICES[SET]),
            data=body, headers={"xi-api-key": key, "Content-Type": "application/json"})
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                raw = path + ".raw"
                open(raw, "wb").write(r.read())
            # Lautstaerke LINEAR auf -16 LUFS (wie die alten Brian-Clips). Kein loudnorm:
            # das arbeitet auf 1,5-s-Clips im Einschrittmodus als Kompressor und macht den Klang plump.
            subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", raw, "-af",
                            "aresample=44100,volume=%ddB,alimiter=limit=0.84:level=false" % gain_db(raw),
                            "-ar", "44100", "-codec:a", "libmp3lame", "-b:a", "128k", path], check=True)
            os.remove(raw)
            ok += 1
        except Exception as e:
            fail += 1
            print("FAIL", k, str(e)[:120])
        time.sleep(0.3)
    print("{}: {}/{} ok, {} fail".format(SET, ok, len(todo), fail))
