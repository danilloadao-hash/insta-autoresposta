# Crítica de design (impeccable critique, etapa 15, 2026-12-25)

Método: duas avaliações isoladas em paralelo. A = revisão de design no navegador (390 e 1280 px).
B = detector `impeccable detect` + overlay injetado em 3 telas + medições.

## Nota: 28/40 (bom; o atrito está nos erros e na recuperação)

| # | Heurística | Nota | Problema-chave |
|---|---|---|---|
| 1 | Visibilidade do estado | 3 | Faixa excelente; "Hoje" e "7 dias" iguais nos primeiros dias, sem hora da última atualização |
| 2 | Linguagem do usuário | 3 | Conta fala em TELEGRAM_TOKEN; "Sem envio" sem explicação na lista |
| 3 | Controle e liberdade | 3 | Desfazer no liga/desliga; rascunho guardado ao sair do editor |
| 4 | Consistência | 3 | "Reenviar" é secundário no Início e primário no detalhe; "Toque para…" aparece no computador |
| 5 | Prevenção de erros | 2 | Validação só ao salvar; erro dos posts mistura problema de conexão com o formulário |
| 6 | Reconhecer em vez de lembrar | 3 | O detalhe da falha não diz se reenviar adianta nem até quando dá |
| 7 | Flexibilidade e eficiência | 3 | Reenviar só pelo detalhe |
| 8 | Estética e minimalismo | 3 | A tabela de números ocupa a dobra e empurra os últimos pedidos |
| 9 | Recuperação de erros | 2 | "Não pode receber mensagens" sem próximo passo; "reconecte no painel" sem link |
| 10 | Ajuda | 3 | Dicas junto dos campos; falta explicar os Status |

## Especificidade
Autoral: a paleta Correnteza, a Bricolage, as ondas e a faixa única atendem ao momento de 5 s.
Os pontos genéricos são a tabela de números e o computador, que é só a coluna do celular centralizada.

## Detector (B)
- CLI: saída 0. Um aviso consultivo: `rgb(0 0 0 / 0.3)` (sombra do interruptor) fora do DESIGN.md. É um falso positivo; vai para o DESIGN.md.
- Overlay: **contraste 4,2:1** do vermelho de falha sobre o fundo rosado (Início); **placeholder 4,48:1** (`#757575`, padrão do navegador) no editor.
- Medições: filtros Todos/Falhas com **40 px** de altura (< 44); botão "Entrar" desabilitado ~2,5:1. Foco visível em 100% dos elementos. Nenhum interativo sem nome.
- Descartados: o contraste das abas (erro de leitura do fundo translúcido) e os rádios de 13 px (estão dentro de rótulos de 48 px).

## Correção de A
A revisão de design disse que "Voltar" no editor descarta as alterações. Isso não confere: o rascunho é guardado e um aviso informa. Item descartado.

## Prioridades
| P | Problema | Onde | Correção | Etapa |
|---|---|---|---|---|
| P1 | Falha sem próximo passo; "Reenviar" aparece mesmo para motivo permanente | Detalhe, Início | Cada motivo com frase de ação e prazo ("dá para reenviar até 30/12"); esconder o reenvio quando o motivo for permanente; o reenvio em lote só pega os reenviáveis | 16 |
| P1 | Erro de conexão/token fora de contexto e sem caminho | Editor (Um post), motivos de token | Estado próprio no seletor de post com link "Ir para Conta"; motivos de token com botão para a Conta | 16 |
| P2 | Contraste: vermelho de falha 4,2:1; placeholder 4,48:1; "Entrar" desabilitado | estilo.css | Escurecer `--falha`/clarear o fundo; definir a cor do placeholder; desabilitado com contraste legível | 16 |
| P2 | Formulário com erro: foco perdido, vários `role=alert` ao mesmo tempo | Nova Regra | Foco no 1º campo inválido; erros por `aria-describedby`; um resumo só | 16 |
| P2 | Hierarquia da ação no estado de falha | Início | Ação primária "Ver falhas" (cheia); faixa com "Ver o motivo"; "Reenviar" secundário | 16 |
| P2 | Filtros com 40 px | Pedidos | Altura de 44 px | 17 |
| P3 | Textos: Telegram técnico, "Sem envio" sem dica, "Toque" no computador, token sempre exposto | Conta, lista | Linguagem leiga; "Trocar o token" recolhido; verbo neutro ("Ver") | 16 |
| P3 | A tabela de números domina a dobra | Início | Uma linha compacta (hoje · 7 dias) abaixo dos últimos pedidos | 16 |
| P3 | Interruptor com nome que muda; itens da lista com nome longo | Regras, listas | Nome fixo "Regra FLUXO"; `aria-label` resumido no item | 16 |
| P3 | Computador: só a coluna do celular | Global | Aceitável (celular primeiro); revisar na etapa 17 | 17 |
| P3 | Textarea não cresce (etapa 14) | Editor | Altura automática | 17 |
