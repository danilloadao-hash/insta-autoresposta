# Capturas "antes" (etapa 14, 2026-12-25)

Painel usado como usuário, em 390 × 844 (celular), com dados fictícios: conta conectada,
2 Regras (FLUXO ligada; GUIA desligada, de um post), 12 Pedidos (10 enviados, 2 falhas) e 1 comentário sem envio.
Mais 1280 px (computador) e modo escuro.

| Arquivo | Fluxo |
|---|---|
| 01–02 | Entrar; senha errada |
| 03–04 | Início com 2 falhas; confirmação "Sim, reenviar" na linha |
| 05–06 | Pedidos; filtro Falhas |
| 07–09 | Detalhe: falhou, sem envio, enviado |
| 10–12 | Regras; desligar com "Desfazer"; ligar |
| 13 | Editor com teste ao vivo ("manda o Flúxo aí!" → receberia) |
| 14 | Nova Regra com erros de validação |
| 15 | Conta |
| 16–17 | Início no computador e no modo escuro |

## O que funcionou
- A faixa de estado é lida em 1 s; tocar nela leva às falhas.
- Desligar mostra o aviso de consequência + Desfazer; ligar confirma.
- Validação aparece campo a campo, em português, com o que fazer.
- O teste ao vivo reconhece acento e maiúscula.
- O modo escuro e o computador funcionam sem ajuste.

## Observações para as etapas 15–19
1. **Editor:** a caixa da mensagem não cresce com o texto, e a mensagem longa fica cortada (13).
2. **Conta:** o texto do Telegram usa jargão ("Defina TELEGRAM_TOKEN e TELEGRAM_CHAT_ID no servidor").
3. **Início:** "Reenviar 2 falhas" inclui falhas definitivas ("Esta pessoa não pode receber mensagens agora"), que vão falhar de novo.
4. **Pedidos:** a lista não separa por dia; com muitos itens, "há 7 h" e "há 8 h" se misturam. Não mostra de qual post veio.
5. **Entrar:** o botão desabilitado (sem senha) fica cinza-esverdeado e com cara de "carregando".
6. **Navegação:** na tela Conta nenhuma aba fica marcada, e o ícone do topo não indica a tela atual.
7. **Lista:** dois itens seguidos da mesma pessoa (sem envio + enviado) podem confundir; falta ligar um ao outro.
8. **Prints de página inteira:** a barra de abas fixa cobre conteúdo no meio (artefato da captura, não do uso real).
