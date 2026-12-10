#!/usr/bin/env python3
"""KAY 09.12.: No-Score-Clips statt 'BUST!' (Brian, EN + DE): ph-ns-1..5 + ph-din2.
Laedst die Texte aus src/caller-texts.js (ueber die generierte Satzliste), damit
Clip == App-Text. Danach loudnorm (Kays Regel: Stimme immer klar)."""
import json, os, subprocess, sys, urllib.request, time

key = open("/root/.elevenlabs-key").read().strip()
VID = "nPczCjzI2devNBz1zQrb"  # Brian
ROOT = "/var/www/dart-app-caller/elevenlabs-brian"
sent = json.load(open(sys.argv[1] if len(sys.argv) > 1 else "/tmp/caller-sentences.json"))
todo = {k: v for k, v in sent.items() if k.startswith("en/ph-ns-") or k.startswith("de/ph-ns-") or k == "en/ph-din2" or k == "de/ph-din2"}
ok = fail = 0
for k, text in todo.items():
    lang, clip = k.split("/", 1)
    d = os.path.join(ROOT, lang); os.makedirs(d, exist_ok=True)
    path = os.path.join(d, clip + ".mp3")
    if os.path.exists(path) and os.path.getsize(path) > 800:
        ok += 1; continue
    body = json.dumps({"text": text, "model_id": "eleven_multilingual_v2", "language_code": lang[:2], "voice_settings": {
        "stability": 0.4, "similarity_boost": 0.85, "style": 0.55, "speaker_boost": True}}).encode()
    req = urllib.request.Request(
        "https://api.elevenlabs.io/v1/text-to-speech/{}?output_format=mp3_44100_128".format(VID),
        data=body, headers={"xi-api-key": key, "Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            raw = path + ".raw"
            open(raw, "wb").write(r.read())
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", raw, "-af",
            "loudnorm=I=-16:TP=-1.5:LRA=11", "-codec:a", "libmp3lame", "-q:a", "2", path], check=True)
        os.remove(raw)
        ok += 1
    except Exception as e:
        fail += 1; print("FAIL", k, str(e)[:120])
    time.sleep(0.3)
print("noscore: {}/{} ok, {} fail".format(ok, len(todo), fail))
