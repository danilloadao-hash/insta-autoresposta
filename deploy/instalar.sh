#!/usr/bin/env bash
# Primeira instalação na VPS (uma vez), como root, depois do primeiro publicar.sh.
# Cria o usuário do serviço, o arquivo de segredos (senha do painel aleatória) e o bloco do Caddy.
set -euo pipefail
APP=/opt/insta-autoresposta
id insta >/dev/null 2>&1 || useradd --system --home "$APP" --shell /usr/sbin/nologin insta
mkdir -p /var/lib/insta-autoresposta /var/backups/insta-autoresposta
chown -R insta: /var/lib/insta-autoresposta "$APP"
chmod 700 /var/lib/insta-autoresposta /var/backups/insta-autoresposta
if [ ! -f /etc/insta-autoresposta.env ]; then
  SENHA=$(node -e "console.log(require('crypto').randomBytes(12).toString('base64url'))")
  HASH=$(cd "$APP" && node -e "import('./server/acesso.ts').then(m=>console.log(m.gerarHash(process.argv[1])))" "$SENHA")
  VERIFY=$(node -e "console.log(require('crypto').randomBytes(16).toString('hex'))")
  umask 077
  printf 'SENHA_HASH=%s\nVERIFY_TOKEN=%s\nAPP_SECRET=\nTELEGRAM_TOKEN=\nTELEGRAM_CHAT_ID=\n' "$HASH" "$VERIFY" > /etc/insta-autoresposta.env
  printf 'Senha do painel: %s\nVERIFY_TOKEN (cole na Meta): %s\n' "$SENHA" "$VERIFY" > /root/insta-autoresposta-acesso.txt
  echo "Senha e VERIFY_TOKEN em /root/insta-autoresposta-acesso.txt"
fi
cp "$APP/deploy/insta-autoresposta.service" /etc/systemd/system/insta-autoresposta.service
systemctl daemon-reload
systemctl enable --now insta-autoresposta
grep -q 'insta.187.41.96.184.sslip.io' /etc/caddy/Caddyfile || cat "$APP/deploy/Caddyfile" >> /etc/caddy/Caddyfile
caddy validate --config /etc/caddy/Caddyfile && systemctl reload caddy
( crontab -l 2>/dev/null | grep -v insta-autoresposta/deploy/backup.sh; echo '35 3 * * * /opt/insta-autoresposta/deploy/backup.sh' ) | crontab -
systemctl is-active insta-autoresposta
