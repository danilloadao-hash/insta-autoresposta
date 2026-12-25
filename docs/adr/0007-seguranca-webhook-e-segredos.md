# Webhook com assinatura verificada; segredos só em variável de ambiente

Status: Aceita · Tipo: Reversível

Todo POST do webhook tem o `X-Hub-Signature-256` conferido por HMAC com o App Secret, e o que não bate é descartado; o GET de verificação confere o verify token. App Secret, verify token, hash da senha do Administrador e token do bot do Telegram ficam em `/etc/insta-autoresposta/app.env` (fora do repo, que é público). O Token da Meta fica no banco, porque é renovado pelo próprio app, e nunca aparece em logs nem no painel.
