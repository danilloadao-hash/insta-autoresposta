# Nota final de intuitividade (etapa 19, 2026-12-25)

Método: diagnóstico rápido de *The Design of Everyday Things* (5 perguntas × 2 pontos), aplicado ao painel no celular depois das etapas 16–18.

**Nota: 9/10** (era ~6 na crítica da etapa 15).

| Pergunta | Pontos | Evidência |
|---|---|---|
| Dá para saber o que fazer? | 2 | Faixa de estado diz a situação em uma frase e leva ao lugar certo; "Ver falhas" é a ação principal; abas com nome do conteúdo. |
| Dá para entender o que aconteceu? | 2 | Aviso após cada ação ("GUIA ligada", "N envios voltaram para a fila"); teste ao vivo mostra se o comentário dispararia; cada falha diz motivo e prazo. |
| Dá para se recuperar de erros? | 2 | Desligar tem "Desfazer"; rascunho da Regra é guardado; reenvio em lote pede confirmação na linha; foco vai ao primeiro campo com erro. |
| Os controles ficam perto do que afetam? | 2 | Interruptor ao lado de cada Regra; Reenviar dentro do pedido; "Ir para Conta" na falha de token. |
| Opções impossíveis ficam escondidas? | 1 | Reenviar some quando não adianta (pessoa bloqueou, passou dos 7 dias). Falta: o painel não impede criar duas Regras com palavras que se sobrepõem a ponto de confundir (só avisa ao ligar). |

## Corrigido nesta etapa
- Faixa dizia "1 envio falhou" enquanto a tabela mostrava 2 falhas (a faixa conta só as que dá para reenviar). Agora diz "1 falha para reenviar", e a tabela segue contando todas.

## O que só o uso real vai dizer
- Se os textos de erro da Meta batem com o que `traduzirErroGraph` espera (teste com a conta real).
- Se 3,5 s é tempo bastante para ler o aviso flutuante.
