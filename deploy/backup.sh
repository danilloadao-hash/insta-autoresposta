#!/usr/bin/env bash
# Backup diário do banco (cópia consistente), retenção de 14 dias (dados pessoais: não guardar além do necessário).
set -euo pipefail
DESTINO=/var/backups/insta-autoresposta
DIA=$(date +%F)
mkdir -p "$DESTINO"
node -e "const {DatabaseSync}=require('node:sqlite');new DatabaseSync('/var/lib/insta-autoresposta/insta.db').exec(\"VACUUM INTO '$DESTINO/$DIA.db'\")"
chmod 600 "$DESTINO/$DIA.db"
find "$DESTINO" -name '*.db' -mtime +14 -delete
