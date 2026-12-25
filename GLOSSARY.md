# Autoresposta de Instagram

Responde automaticamente, no direct, quem comenta uma palavra-chave num post ou Reels da conta.

## Gatilho

**Regra**:
Combinação de Palavra-chave, Mensagem, Respostas públicas e Escopo, que pode estar ligada ou desligada.
_Avoid_: automação, gatilho, campanha

**Palavra-chave**:
Palavra que, presente inteira num Comentário (sem diferenciar maiúscula/minúscula nem acento), faz a Regra disparar.
_Avoid_: keyword, código, isca

**Escopo**:
Onde a Regra vale: em todos os posts da conta ou em um post específico.
_Avoid_: alvo, filtro

**Comentário**:
Comentário principal de terceiro num post da conta; respostas a comentários e comentários da própria conta não contam.
_Avoid_: reply, menção

## Atendimento

**Pedido**:
Registro de que um Comentário disparou uma Regra para uma Pessoa; no máximo um por Pessoa por Regra.
_Avoid_: lead, contato, solicitação

**Pessoa**:
Conta do Instagram que fez o Comentário, identificada pelo ID do Instagram.
_Avoid_: usuário, cliente, seguidor

**Mensagem**:
Texto enviado no direct da Pessoa como Resposta privada ao Comentário.
_Avoid_: DM, template

**Resposta privada**:
Envio no direct vinculado a um Comentário; um por Comentário, em até 7 dias depois dele.
_Avoid_: private reply, inbox

**Resposta pública**:
Resposta visível sob o Comentário, escolhida entre as frases da Regra em rodízio.
_Avoid_: reply público, comentário de volta

**Status do Pedido**:
Situação do envio: na fila, enviado ou falhou.
_Avoid_: estado, resultado

**Reenvio**:
Nova tentativa, pedida pelo administrador, de um Pedido que falhou.
_Avoid_: retry manual

## Operação

**Administrador**:
O dono da conta, único que acessa o painel.
_Avoid_: usuário, operador

**Token**:
Credencial da Meta que autoriza a conta a responder; vale 60 dias e é renovada antes disso.
_Avoid_: chave, senha

**Alerta**:
Aviso ao Administrador pelo Telegram sobre falha de envio ou de renovação do Token.
_Avoid_: notificação, e-mail
