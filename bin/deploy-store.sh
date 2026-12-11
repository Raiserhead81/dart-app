#!/usr/bin/env bash
# DartPro PLAY-STORE: Website (build/store/www) -> https://dart-store.gemivo.de
# Tor: nur die App mit dem Geheimnis (cookieSecret in store-android/config.json) sieht die Seite.
# Aufruf: node bin/build-store.mjs && bash bin/deploy-store.sh
set -euo pipefail
cd "$(dirname "$0")/.."
SERVER=${SERVER:-root@116.203.204.226}
KEY=${KEY:-$HOME/.ssh/gemivo}
HOST=${HOST:-dart-store.gemivo.de}
SECRET=$(python3 -c "import json;print(json.load(open('store-android/config.json'))['cookieSecret'])")
[ -n "${SECRET:-}" ] || { echo "cookieSecret fehlt in store-android/config.json"; exit 1; }
node bin/build-store.mjs >/dev/null
grep -q "'store'" build/store/www/flavor.js || { echo "build/store ist keine Store-Variante"; exit 1; }
SSHO="ssh -i $KEY -o BatchMode=yes $SERVER"
# EINE Verbindung fuer alles (PerSourcePenalty von sshd mag viele kurze Verbindungen nicht)
CM=/tmp/dart-store-deploy.sock
SSHO="ssh -i $KEY -o BatchMode=yes -o ControlMaster=auto -o ControlPath=$CM -o ControlPersist=600 $SERVER"
rs() { rsync -az -e "ssh -i $KEY -o BatchMode=yes -o ControlMaster=auto -o ControlPath=$CM -o ControlPersist=600" "$@"; }

rs --delete --exclude .well-known build/store/www/ "$SERVER:/var/www/dart-store/"
# Landing-Seite fuer Browser + Store-APK (oeffentlich unter /download/)
rs --exclude .well-known build/store/www/ "$SERVER:/var/www/dart-store/"
$SSHO "mkdir -p /var/www/dart-store-download"
rs store-site/landing.html store-site/datenschutz.html store-site/impressum.html store-site/robots.txt store-site/sitemap.xml "$SERVER:/var/www/dart-store/"
[ -f dist-playstore/dartpro-1.0.0-playstore.apk ] && rs dist-playstore/dartpro-1.0.0-playstore.apk "$SERVER:/var/www/dart-store-download/dartpro-1.0.0.apk"

# 1) Zertifikat (einmalig): HTTP-Block nur fuer ACME, dann certbot --redirect
$SSHO "bash -s" <<EOF
set -euo pipefail
mkdir -p /var/www/dart-store /var/www/letsencrypt /etc/nginx/sites-available /etc/nginx/sites-enabled
if [ ! -f /etc/letsencrypt/live/$HOST/fullchain.pem ]; then
  printf 'server {\n  listen 80; listen [::]:80;\n  server_name $HOST;\n  location ^~ /.well-known/acme-challenge/ { root /var/www/letsencrypt; }\n  location / { return 404; }\n}\n' > /etc/nginx/sites-available/$HOST.conf
  ln -sf /etc/nginx/sites-available/$HOST.conf /etc/nginx/sites-enabled/$HOST.conf
  nginx -t && systemctl reload nginx
  certbot certonly --webroot -w /var/www/letsencrypt -d $HOST -n --agree-tos -m kay@gemivo.de --redirect > /tmp/certbot-$HOST.log 2>&1 || { tail -5 /tmp/certbot-$HOST.log; exit 1; }
fi
EOF

# 2) Tor-Map (http-Kontext) + SSL-Serverblock
sed "s|__SECRET__|$SECRET|g" nginx/dart-store-gate.conf > /tmp/dart-store-gate.conf
$SSHO "cat > /tmp/dart-store-gate.conf" < /tmp/dart-store-gate.conf
rm -f /tmp/dart-store-gate.conf
sed "s|__SECRET__|$SECRET|; s|__HOST__|$HOST|g" nginx/dart-store.gemivo.de.conf | $SSHO "cat > /etc/nginx/sites-available/$HOST.conf"
$SSHO "bash -s" <<EOF
set -euo pipefail
test -s /tmp/dart-store-gate.conf && mv /tmp/dart-store-gate.conf /etc/nginx/conf.d/dart-store-gate.conf
ln -sf /etc/nginx/sites-available/$HOST.conf /etc/nginx/sites-enabled/$HOST.conf
nginx -t && systemctl reload nginx
curl -s -o /dev/null -w "Landing (/):     %{http_code}\n" https://$HOST/
curl -s -o /dev/null -w "Datenschutz:     %{http_code}\n" https://$HOST/datenschutz
curl -s -o /dev/null -w "Privacy (EN):    %{http_code}\n" https://$HOST/privacy
curl -s -o /dev/null -w "Impressum:       %{http_code}\n" https://$HOST/impressum
curl -s -o /dev/null -w "App-JS o.Cookie: %{http_code} (soll 404)\n" https://$HOST/js/app.js
curl -s -o /dev/null -w "mit Cookie:  %{http_code}\n" -H "Cookie: dartpro_app=$SECRET" https://$HOST/
curl -s -o /dev/null -w "Stimm-Manifest: %{http_code} " -H "Cookie: dartpro_app=$SECRET" https://$HOST/caller/manifest.json; curl -s -H "Cookie: dartpro_app=$SECRET" https://$HOST/caller/manifest.json | head -c 80; echo
EOF
echo "store-deploy ok: https://$HOST | $(cat build/store/www/VERSION)"
$SSHO -O exit 2>/dev/null || true
