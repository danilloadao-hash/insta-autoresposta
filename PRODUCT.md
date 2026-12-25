# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack
React 19 + Vite + TypeScript no painel; servidor Node puro (`node:http`) + `node:sqlite`; Vitest. Ver docs/adr/0005.

## Users
Um único usuário: o dono da conta profissional do Instagram que divulga o fluxo-dev. Usa o painel principalmente **no celular**, logo depois de publicar um Reels, para conferir se os pedidos estão chegando e saindo, e de vez em quando para editar uma Regra ou reenviar uma falha. O código é público no GitHub, mas ninguém além do dono usa o painel.

## Product Purpose
Quem comenta a Palavra-chave num post recebe automaticamente a Mensagem no direct, sem trabalho manual e sem custo. Sucesso = todo Comentário válido vira Pedido enviado em minutos, e o dono só abre o painel quando quer, não porque precisa.

## Positioning
Substitui o ManyChat (25 contatos/mês no grátis) por um app próprio, custo zero, rodando na própria VPS e usando só a API oficial da Meta, sem RPA (ADR 0001).

## Operating Context
- Gatilho: Reels pedindo "Comenta FLUXO que eu te mando o passo a passo".
- O painel é olhado em momentos curtos, no celular, muitas vezes em rede móvel.
- Falhas chegam como Alerta no Telegram; o painel é onde se resolve (Reenvio, Token).
- Termos de negócio: GLOSSARY.md.

## Capabilities and Constraints
- Regras (Palavra-chave, Mensagem em texto simples com link, frases de Resposta pública, Escopo, liga/desliga).
- Lista de Pedidos com Status; Reenvio de falhas; números por Regra/post (pedidos, enviados, falhas, últimos 7 dias).
- Estado do Token (validade, última renovação).
- Login de um único Administrador.
- Limites da Meta: uma Resposta privada por Comentário, até 7 dias depois dele.
- Dados de Pessoas apagados após 90 dias (ADR 0003).
- Sem modo offline.

## Brand Commitments
Identidade própria do fluxo-dev, separada da Engetécnica: nada de marca, cores ou fonte da empresa. Ainda não há logo nem paleta definidos.

## Evidence on Hand
- Texto rascunho da Mensagem em BRIEFING.md.
- Repositório do fluxo-dev: github.com/danilloadao-hash/fluxo-dev.
- Nenhum dado real de Pedidos ainda; não inventar números nem depoimentos.

## Product Principles
1. Silencioso quando está tudo bem: o painel mostra primeiro se há algo a fazer.
2. Celular primeiro: toda ação principal funciona com uma mão, em tela pequena.
3. Nada de mágica escondida: cada Pedido mostra o que aconteceu e por quê (ex.: "já recebeu por esta Regra").
4. Seguro por padrão: segredos e Token nunca aparecem na tela.
