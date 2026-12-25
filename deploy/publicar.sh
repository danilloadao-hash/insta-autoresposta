#!/usr/bin/env bash
# Publica nova versão na VPS (não toca nos dados nem nos segredos).  bash deploy/publicar.sh
set -euo pipefail
VPS=root@187.41.96.184
npm run verificar
npm run build
tar --force-local -czf /tmp/insta-app.tgz dist server shared deploy package.json
scp /tmp/insta-app.tgz "$VPS":/tmp/
ssh "$VPS" 'set -e; mkdir -p /opt/insta-autoresposta && tar -xzf /tmp/insta-app.tgz -C /opt/insta-autoresposta && rm /tmp/insta-app.tgz && chmod +x /opt/insta-autoresposta/deploy/*.sh && (id insta >/dev/null 2>&1 && chown -R insta: /opt/insta-autoresposta || true) && (systemctl is-enabled insta-autoresposta >/dev/null 2>&1 && systemctl restart insta-autoresposta && sleep 2 && systemctl is-active insta-autoresposta || echo "primeira vez: rode bash /opt/insta-autoresposta/deploy/instalar.sh")'
curl -s -o /dev/null -w "site: %{http_code}\n" https://insta.187.41.96.184.sslip.io/ || true
