# Revisão de segurança (etapa 20, 2026-12-25)

Feita lendo o código (o `/security-review` exige rodar dentro do repositório). Escopo: login, sessão, webhook, API do painel, arquivos estáticos, segredos, dados pessoais.

## Conferido e OK
| Área | Como está |
|---|---|
| Senha | scrypt com sal, comparação em tempo constante; hash mal configurado = ninguém entra (sem erro 500). |
| Tentativas | 5 erros por IP → 15 min de bloqueio; mapa limitado em memória. |
| Sessão | 32 bytes aleatórios; no banco só o SHA-256; cookie HttpOnly, SameSite=Strict, Secure em produção; 30 dias; "Sair" apaga no servidor. |
| Pedidos forjados (CSRF) | SameSite=Strict + cabeçalho `X-Painel: 1` exigido em todo POST/PUT/DELETE da API. |
| Webhook | Assinatura `X-Hub-Signature-256` (HMAC do corpo bruto, tempo constante); sem `APP_SECRET` recusa tudo; corpo com limite de tamanho. Testado: POST sem assinatura → 401. |
| Arquivos do painel | Caminho resolvido e checado contra `dist/`; `%` malformado não derruba; testado contra `../`. |
| Token do Instagram | Vai no cabeçalho `Authorization` (a renovação usa a query, como a Meta exige); nunca é devolvido pela API; erros de rede viram texto genérico, sem URL. |
| Segredos no repositório público | `.env`, `dados/`, `*.db` no `.gitignore`; histórico inteiro varrido por tokens da Meta, hash de senha e token do Telegram: nada encontrado. |
| SQL | Sempre com parâmetros (`?`). |
| Cabeçalhos | `nosniff`, `no-referrer`, `X-Frame-Options: DENY`. |

## Corrigido nesta etapa
- **Content-Security-Policy**: scripts só do próprio painel, sem `eval`, sem ser embutido em outro site, imagens também do CDN do Instagram. Conferido no navegador sem bloqueios.
- **HSTS** em produção.

## Riscos aceitos (e o que fazer)
- **IP vem do `X-Forwarded-For`.** Só é confiável porque o servidor escuta em `127.0.0.1` e o Caddy é o único na frente. Não expor a porta 3340 direto na internet.
- **Bloqueio é por IP.** Quem tiver muitos IPs (ex.: IPv6) consegue mais tentativas. Mitigação: senha longa (4+ palavras ou 16+ caracteres) no `SENHA_HASH`.
- **Dados pessoais** (usuário e texto do comentário) ficam no banco da VPS; a retenção já apaga o que passa do prazo. Proteger o arquivo com permissão só do usuário do serviço.
