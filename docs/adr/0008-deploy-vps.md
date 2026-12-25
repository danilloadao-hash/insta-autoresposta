# Deploy na VPS atual: Caddy + systemd

Status: Aceita · Tipo: Reversível

`insta.187.41.96.184.sslip.io` → Caddy (HTTPS Let's Encrypt, exigido pela Meta para o webhook) → `127.0.0.1:3340` (confirmar porta livre na hora do deploy), serviço systemd `insta-autoresposta`. Banco em `/opt/insta-autoresposta/dados`, com backup diário no padrão dos outros apps. A purga de 90 dias e a renovação do Token rodam como tarefas agendadas dentro do processo, sem cron externo.
