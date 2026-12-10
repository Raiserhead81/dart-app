#!/usr/bin/env python3
"""APK-Test auf dem Emulator (adb): nach Text suchen/tippen, Screenshot, Logcat-Fehler.
Aufruf: python3 scripts/apk-test.py <schritt> ...   (Schritte siehe STEPS)"""
import re, subprocess, sys, time, xml.etree.ElementTree as ET
from pathlib import Path
A = str(Path.home() / 'android-sdk/platform-tools/adb')
OUT = str(Path.home() / 'Pictures/dartpro-shots-v2/apk')
Path(OUT).mkdir(parents=True, exist_ok=True)
def sh(*c):
    try: return subprocess.run([A] + list(c), capture_output=True, text=True, timeout=15).stdout
    except subprocess.TimeoutExpired: return ''
def nodes():
    for _ in range(4):
        xml = sh('exec-out', 'uiautomator', 'dump', '/dev/tty')
        try: return list(ET.fromstring(xml[xml.index('<?xml'):xml.index('</hierarchy>') + 13]).iter('node'))
        except (ValueError, ET.ParseError): time.sleep(0.8)
    return []
def find(text, exact=False):
    for n in nodes():
        t = n.get('text', '') + ' ' + n.get('content-desc', '')
        if (t.strip() == text) if exact else (text in t): return n
    return None
def center(n):
    x1, y1, x2, y2 = map(int, re.findall(r'\d+', n.get('bounds')))
    return (x1 + x2) // 2, (y1 + y2) // 2
def tap(text, exact=False, tries=6):
    for _ in range(tries):
        n = find(text, exact)
        if n is not None:
            x1, y1, x2, y2 = map(int, re.findall(r'\d+', n.get('bounds')))
            if not (80 < y1 and y2 < 2260):  # unter/ueber dem sichtbaren Bereich -> scrollen
                sh('shell', 'input', 'swipe', '540', '1700', '540', '700', '300'); time.sleep(0.6); continue
            x, y = center(n); sh('shell', 'input', 'tap', str(x), str(y)); return True
        time.sleep(0.6)
    print('  NICHT GEFUNDEN:', text); return False
def shot(name):
    png = subprocess.run([A, 'exec-out', 'screencap', '-p'], capture_output=True).stdout
    Path(OUT, name + '.png').write_bytes(png); print('  bild', name)
def errors():
    log = sh('logcat', '-d')
    bad = [l for l in log.splitlines() if re.search(r'FATAL EXCEPTION|AndroidRuntime: |Uncaught|E/chromium.*(ERROR|Uncaught)|ERR_|BillingClient.*(Error|error)', l)]
    return bad
def dump_texts():
    seen = []
    for n in nodes():
        t = n.get('text', '').strip()
        if t and t not in seen: seen.append(t)
    return ' | '.join(seen)
if __name__ == '__main__':
    print(dump_texts()[:900])
