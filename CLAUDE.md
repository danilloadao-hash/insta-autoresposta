# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## O que é

**insta-autoresposta**: quem comenta a Palavra-chave num post do Instagram recebe a Mensagem no direct automaticamente, pela API oficial da Meta (webhook de comentários + Resposta privada). Tem um painel pensado para celular, de um único Administrador. Roda na VPS em `insta.187.41.96.184.sslip.io`.

**O repositório é PÚBLICO.** Nunca commite segredos, tokens, `.env`, banco, dados de Pessoas, nem nada da Engetécnica (marca, cores, e-mail corporativo).

Leia antes de mexer:
- `BRIEFING.md`: escopo v1 fechado no grilling.
- `GLOSSARY.md`: vocabulário obrigatório no código, na interface e nas mensagens (ex.: "Pedido", não "lead"; "Regra", não "automação").
- `PRODUCT.md`: usuário, celular primeiro, princípios.
- `docs/MODULOS.md`: módulos e seams.
- `docs/SHAPE.md`: telas e os ajustes de usabilidade (§8).
- `docs/adr/`: decisões. Não contrarie uma ADR sem criar outra que a substitua.

Progresso do projeto em `FLUXO-DEV.md` (skill `/fluxo-dev`).

## Stack e comandos

Mesma stack do EngeAudit (`C:\dev\auditoria-iso`), que é a referência para copiar padrões de servidor, autenticação (scrypt + cookie) e deploy (Caddy + systemd):

- React 19 + Vite + TypeScript no painel, servidor em Node puro (`node:http`, TypeScript executado direto pelo Node) e banco `node:sqlite`, sem ORM e sem framework HTTP. Testes com Vitest.
- Comandos (a criar na etapa 9): `npm run dev` (painel), `npm run servidor` (API + webhook, porta 3340), `npm test` e `npm run verificar` (tsc + testes). Um teste isolado: `npx vitest run caminho/arquivo.test.ts -t "nome"`.

## Arquitetura (regras que atravessam arquivos)

- **`casar()` é puro** e concentra todo o reconhecimento de comentário: Palavra-chave inteira sem diferenciar maiúscula/minúscula nem acento, Escopo, Regra desligada, e ignora comentários da própria conta e respostas. Não duplique essa lógica.
- **O webhook só valida a assinatura (`X-Hub-Signature-256`), grava e responde 200.** Todo envio acontece em `atendimento.processarFila(agora)`, nunca dentro da requisição (ADR 0006).
- **A idempotência fica no banco:** chave única no ID do Comentário e chave única (Pessoa, Regra) no Pedido. A Meta reenvia eventos.
- **Seams com dois adapters:** `Meta`, `Alertas` (Telegram) e `Relogio`. Os testes usam `MetaFalsa`, `AlertasFalsos`, relógio fixo e SQLite `:memory:`. Nenhum módulo chama `Date.now()` ou `fetch` direto.
- **Segredos** ficam só em `/etc/insta-autoresposta/app.env` (ADR 0007). O Token da Meta fica no banco e nunca vai para log, resposta HTTP ou painel.
- **Retenção:** dados de Pessoas são apagados em 90 dias por `purgar(agora)`. Fica só o contador agregado (ADR 0003).
- **Textos para o usuário** são em pt-BR e explicam o que fazer. Erros da Meta são traduzidos e nunca exibidos crus.
