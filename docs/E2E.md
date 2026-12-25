# Teste de ponta a ponta (etapa 22, 2026-12-25)

Painel real no navegador (390 px), banco vazio, Meta falsa local (`scripts/e2e/meta-falsa.mjs`, porta 3392) via `META_RAIZ`, comentários enviados ao webhook com assinatura válida (`scripts/e2e/comentar.mjs`).

Como repetir: `node scripts/e2e/meta-falsa.mjs` e, em outro terminal, o servidor com `APP_SECRET=segredo-teste META_RAIZ=http://127.0.0.1:3392 PORTA=3391 SENHA_HASH=…`.

| # | Passo | Resultado |
|---|---|---|
| 1 | Senha errada | "Senha incorreta" ✔ |
| 2 | Entrar | Faixa "Conecte sua conta do Instagram." ✔ |
| 3 | Conectar token | Conta @conta.teste ✔ |
| 4 | Nova Regra FLUXO + teste ao vivo "manda o flúxo aí" | "Este comentário receberia a mensagem." ✔ |
| 5 | Criar Regra | "Regra criada e ligada." ✔ |
| 6 | 3 comentários (com palavra, sem palavra, repetido) | 1 direct + 1 resposta pública; sem palavra ignorado; repetido = Sem envio ✔ |
| 7 | Meta responde token inválido (190) | Faixa "1 falha para reenviar." ✔ |
| 8 | Detalhe da falha | Motivo + "Reconecte a conta… até 1 de jan." + Ir para Conta ✔ |
| 9–10 | Reenviar com a Meta normal | "Reenviado." → Enviado em ≤ 15 s ✔ |
| 11–12 | Desligar Regra / Desfazer | Aviso com Desfazer; volta a ligada ✔ |
| 13 | Comentário com Regra desligada | Ignorado ✔ — **mas a faixa dizia "Tudo certo."** → corrigido |
| 14–16 | Sair | Volta ao login, recarregar mantém fora, API 401 ✔ |

## Corrigido
- Início com todas as Regras desligadas agora avisa "Todas as Regras estão desligadas." e leva às Regras.
- `scroll-padding-bottom`: foco por teclado e rolagem automática não escondem mais o último botão (ex.: Sair) sob a barra de abas.

## Observação para depois
- Erro de token (190) no envio marca o Pedido, mas não muda o estado do token na Conta; o painel só diz "token venceu" pela data. Avaliar no teste real com a Meta.
