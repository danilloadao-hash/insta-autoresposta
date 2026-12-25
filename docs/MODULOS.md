# Módulos e seams

Vocabulário: skill codebase-design (módulo, interface, seam, adapter). Termos de negócio: GLOSSARY.md.

## Módulos

### 1. `casamento` (puro, sem dependências)
`casar(comentario, regras, contaId): Regra | null`
Esconde: normalização de caixa/acento, palavra inteira ("influxo" não casa), Escopo (global × post),
Regra desligada, ignorar Comentário da própria conta e respostas a comentários, desempate entre Regras.
Testes: tabela de exemplos, sem mocks. É onde mora a maioria dos casos de borda.

### 2. `atendimento` (núcleo profundo)
Interface com três operações:
- `receber(evento)`: grava o Comentário cru e cria o Pedido se casar (idempotente por ID do Comentário e por Pessoa+Regra)
- `processarFila(agora)`: envia o que estiver vencido, aplica as 3 tentativas com espera crescente, marca enviado/falhou e dispara o Alerta
- `reenviar(pedidoId)`: volta um Pedido que falhou para a fila

Esconde: escolha da Resposta pública em rodízio, janela de 7 dias, distinção entre erro definitivo e temporário da Meta, regra de Alerta (sem repetir alerta a cada falha).
Testes: banco SQLite `:memory:` + `MetaFalsa` + relógio injetado. Cobrem a ADR 0002 (uma por Pessoa por Regra) e a ADR 0006 (fila).

### 3. `token`
`garantir(agora)`: renova se faltarem menos de 30 dias e avisa se falhar. `renovar(agora)`: renovação imediata (botão do painel), que registra a falha no mesmo estado.
Testes: `MetaFalsa` + relógio.

### 4. `retencao`
`purgar(agora)`: apaga dados de Pessoas com mais de 90 dias e atualiza o contador agregado (ADR 0003).
Testes: `:memory:` + relógio.

### 4b. `saude`
`registrarEvento(agora)` / `verificar(agora)`: avisa uma vez se, com Regra ligada, nenhum evento chegou em 24 h.
Testes: `:memory:` + `AlertasFalsos` + relógio.

### 4c. `regras`
`criarRegra`, `atualizarRegra`, `ligarRegra` (recusa conflito de palavra e grava a hora em segundos), `validarRegra`.
Todas as regras de Regra moram aqui; a rota só traduz HTTP.

### 5. `webhook` (borda HTTP fina)
`verificarAssinatura(corpoBruto, cabecalho, segredo): boolean` (puro) + rotas GET/POST que só chamam `atendimento.receber`.
Testes: assinatura com vetores conhecidos; rota com corpo assinado.

### 6. `painel` (API HTTP + React)
Login (um Administrador, limite de tentativas), CRUD de Regras, lista de Pedidos, números, botão de Reenvio.
Lê o banco e chama `atendimento.reenviar`; não contém regra de negócio.

## Seams reais (dois adapters cada)

| Seam | Adapter de produção | Adapter de teste |
|---|---|---|
| `Meta` (respostaPrivada, respostaPublica, renovarToken) | HTTP na Graph API do Instagram | `MetaFalsa` (grava chamadas, simula erro temporário/definitivo) |
| `Alertas` (enviar texto) | Bot do Telegram | `AlertasFalsos` (lista em memória) |
| `Relogio` (agora) | `Date.now` | relógio fixo/avançável |

O banco **não** é seam: produção e testes usam o mesmo `node:sqlite`, só muda o arquivo pelo `:memory:`.

## Agendamento
Um `setInterval` chama `processarFila` (a cada 15 s); outro, de hora em hora, chama `token.garantir`, `purgar` e `saude.verificar`.
Ele fica fora dos módulos, que só recebem `agora`, por isso o agendamento não precisa de teste próprio.
