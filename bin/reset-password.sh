#!/usr/bin/env bash
# DartPro: Passwort eines Kontos neu setzen (Admin, nur Kay).
# Aufruf: bash bin/reset-password.sh <Name> <NeuesPasswort>
# Sichert vorher die DB nach /root/dart.db.bak-pwreset-<datum>.
set -euo pipefail
NAME="${1:?Name fehlt}"; PW="${2:?Passwort fehlt}"
[ ${#PW} -ge 8 ] || { echo "Passwort: mindestens 8 Zeichen"; exit 1; }
ssh -i "$HOME/.ssh/gemivo" root@116.203.204.226 "cd /opt/dart-app-api/server && cp data/dart.db /root/dart.db.bak-pwreset-\$(date +%Y%m%d-%H%M%S) && N='$NAME' PW='$PW' node --input-type=module -e \"
import { hashPassword } from './auth.js';
const sqlite = process.getBuiltinModule('node:sqlite');
const db = new sqlite.DatabaseSync('data/dart.db');
const r = db.prepare('UPDATE users SET pass_hash=? WHERE lower(name)=lower(?)').run(hashPassword(process.env.PW), process.env.N);
console.log(r.changes === 1 ? 'Passwort fuer ' + process.env.N + ' neu gesetzt' : 'Konto nicht gefunden');
\""
