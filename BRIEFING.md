# Briefing — Autoresposta de Instagram (comentário → DM)

Ponto de partida para o `/fluxo-dev`. Origem: conversa de 2026-12-22.

## Problema
O Reels de divulgação do **fluxo-dev** pede "Comenta FLUXO que eu te mando o passo a passo".
Responder cada comentário no direct à mão não escala. O ManyChat resolve, mas o plano grátis
só cobre 25 contatos/mês (pagos: US$ 14 / 29 / 69 por mês).

## Ideia
App próprio que, quando alguém comenta a palavra-chave num post/Reels, envia automaticamente
uma mensagem no direct da pessoa (e opcionalmente responde o comentário publicamente).

## Decisões já tomadas
- **Usar a API oficial da Meta** (Instagram Graph API: webhooks de comentário + Private Replies).
- **Nada de RPA/robô na tela** — viola os Termos do Instagram e arrisca bloqueio/suspensão da conta.
- Custo alvo: zero (rodar na VPS que já hospeda os outros apps).
- Conta-alvo: o Instagram profissional do usuário (uso próprio, não multi-cliente — a confirmar no grilling).

## Mensagem que será enviada (rascunho)
> Fala! 👋 Aqui está o fluxo-dev, 100% grátis:
> 🔗 github.com/danilloadao-hash/fluxo-dev
> Como instalar: abra o Claude Code e peça "Instale a skill fluxo-dev do repositório github.com/danilloadao-hash/fluxo-dev". Depois abra uma nova sessão e digite /fluxo-dev.
> 💡 Dica: use Opus no esforço Low para não torrar token.

## Perguntas em aberto (para o grilling)
- Uma palavra-chave só ou várias, cada uma com sua mensagem? Por post ou global?
- Precisa de painel (ver quem pediu, reenviar, editar texto) ou só configuração?
- Responder publicamente o comentário também?
- Evitar mandar duas vezes para a mesma pessoa?
- Permissões da Meta: o modo de desenvolvimento basta para a própria conta? Renovação do token.
- Limites de envio da Meta e o que fazer se estourar (fila/reenvio).
- Registrar os contatos (LGPD: o que guardar e por quanto tempo).

## Escopo fechado no grilling (2026-12-25)
1. Uso próprio (uma conta), app Meta em modo desenvolvimento, sem App Review.
2. Lista de regras: palavra → mensagem, escopo global ou por post; liga/desliga.
3. Gatilho: contém a palavra inteira, ignora caixa e acento ("influxo" não dispara).
4. Resposta pública no comentário com frases alternadas.
5. Uma DM por pessoa por regra (API: 1 private reply por comentário, até 7 dias).
6. Painel web: pedidos + status, edição de regras/textos, reenviar falhas, números básicos (pedidos/enviados/falhas/7 dias).
7. LGPD: @usuário, ID, data, regra, status por 90 dias (purga automática) + contador agregado.
8. VPS, subdomínio insta.187.41.96.184.sslip.io (HTTPS Let's Encrypt); repo GitHub público.
9. Instagram API com login do Instagram (conta Profissional, sem Página do Facebook).
10. Token renovado sozinho a cada 30 dias; falha → alerta no painel + Telegram.
11. Alertas por bot do Telegram (nada de credenciais da Engetécnica).
12. Fila com 3 tentativas e espera crescente → "falhou"; idempotência por ID do comentário.
13. Sem exigir seguir o perfil na v1.
14. DM em texto simples com link, editável no painel.
15. Login: um admin, senha em hash via variável de ambiente, limite de tentativas.
16. Ignora comentários da própria conta e respostas a comentários.
17. Só comentários novos após a regra ligada; nada de varrer antigos.
