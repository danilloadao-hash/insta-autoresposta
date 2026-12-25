---
name: Autoresposta
description: Painel de celular que responde no direct quem comenta a palavra-chave.
colors:
  nevoa: "#eef2ef"
  papel: "#fbfcfa"
  rio: "#163a36"
  rio-suave: "#4b6662"
  linha: "#d5dfdb"
  correnteza: "#2a6b5f"
  correnteza-forte: "#1f5248"
  calmo-fundo: "#dcebe5"
  falha: "#b3261e"
  falha-fundo: "#f9e3e0"
  atencao: "#8a5d0c"
  atencao-fundo: "#f6ead2"
typography:
  estado:
    fontFamily: "Bricolage Grotesque Variable, system-ui, sans-serif"
    fontSize: "2.4375rem"
    fontWeight: 700
    lineHeight: 1.05
    letterSpacing: "-0.03em"
  titulo:
    fontFamily: "Bricolage Grotesque Variable, system-ui, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 650
    letterSpacing: "-0.01em"
  corpo:
    fontFamily: "Bricolage Grotesque Variable, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
  rotulo:
    fontFamily: "Bricolage Grotesque Variable, system-ui, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 500
rounded:
  p: "8px"
  m: "14px"
  pilula: "999px"
spacing:
  e1: "4px"
  e2: "8px"
  e3: "12px"
  e4: "16px"
  e5: "24px"
  e6: "32px"
  e7: "48px"
components:
  botao:
    backgroundColor: "{colors.correnteza}"
    textColor: "{colors.papel}"
    rounded: "{rounded.pilula}"
    height: "48px"
    padding: "0 24px"
  botao-hover:
    backgroundColor: "{colors.correnteza-forte}"
  botao-secundario:
    backgroundColor: "transparent"
    textColor: "{colors.correnteza}"
    rounded: "{rounded.pilula}"
    height: "48px"
  faixa-calma:
    backgroundColor: "{colors.calmo-fundo}"
    textColor: "{colors.rio}"
    typography: "{typography.estado}"
    rounded: "{rounded.m}"
    padding: "24px"
  faixa-falha:
    backgroundColor: "{colors.falha-fundo}"
    textColor: "{colors.falha}"
  faixa-atencao:
    backgroundColor: "{colors.atencao-fundo}"
    textColor: "{colors.atencao}"
  entrada:
    backgroundColor: "{colors.papel}"
    textColor: "{colors.rio}"
    rounded: "{rounded.p}"
    height: "48px"
    padding: "12px 16px"
  lista:
    backgroundColor: "{colors.papel}"
    rounded: "{rounded.m}"
---

# Design System: Autoresposta

## Overview

**Creative North Star: "Correnteza"**

O nome do projeto, *fluxo*, vira o mundo visual: água fria que corre sozinha. O painel é aberto no celular por alguns segundos, logo depois de um Reels ou de um alerta no Telegram, e tem uma única pergunta para responder: *está tudo correndo, ou tem algo para eu fazer?* Por isso há só uma coisa grande na tela, a **faixa de estado**, uma frase curta e direta ("Tudo certo.", "3 envios falharam.") na cor do estado e com duas ondas desenhadas ao fundo. Todo o resto é quieto: listas sobre papel, números em algarismos tabulares, tipografia com uma só família.

Densidade média, alinhamento sempre à esquerda, uma coluna. O visual foi pensado para ser lido com uma mão, em rede móvel, sob qualquer luz. O modo escuro segue o sistema.

Rejeitado de propósito: identidade da Engetécnica (laranja/grafite/Montserrat), o kit de dashboard SaaS (cartões iguais, métricas gigantes, gradientes) e fundo preto com acento neon.

**Key Characteristics:**
- Uma única peça expressiva (a faixa); o resto se cala.
- Cor só para estado: verde-correnteza = ação e sucesso, vermelho = falha, âmbar = atenção.
- Listas, não grades de cartões.
- Celular primeiro: alvos de 44 px ou mais, abas embaixo, ao alcance do polegar.

## Colors

Névoa fria e tinta verde-rio. As cores quentes aparecem só para avisar alguma coisa.

- **Névoa** (`#eef2ef`): fundo da página. **Papel** (`#fbfcfa`): superfícies de listas, campos e fichas.
- **Rio** (`#163a36`): texto principal; **Rio suave** (`#4b6662`): texto secundário e rótulos (contraste ≥ 4,5:1 sobre névoa e papel).
- **Correnteza** (`#2a6b5f`) / **Correnteza forte** (`#1f5248`): ações, links, interruptor ligado, foco e o status "Enviado".
- **Calmo** (`#dcebe5`): fundo da faixa "Tudo certo", do aviso informativo e da opção escolhida.
- **Falha** (`#b3261e` sobre `#f9e3e0`) e **Atenção** (`#8a5d0c` sobre `#f6ead2`): só para estados. Nunca como decoração.
- **Linha** (`#d5dfdb`): divisórias de lista e bordas de campo.

O modo escuro (`prefers-color-scheme: dark`) inverte para névoa `#0f2421`, papel `#16302c` e texto `#e4efea`, com a correnteza clareada para `#8fd0bd`. Os valores estão em `src/estilo.css`.

## Typography

Uma família só, **Bricolage Grotesque** (variável, com eixo óptico ativo), hospedada no próprio app. Escala de razão ~1,25: 13 / 16 / 20 / 25 / 39 px.

- **Estado** (39 px / 700 / −0,03em): só na faixa de estado e na tela Entrar. É o único "display" do app.
- **Título** (20 px / 650): títulos de seção, palavra-chave da Regra.
- **Corpo** (16 px / 400 / 1,5).
- **Rótulo** (13 px / 500–600): metadados, status, ajudas de campo. Sempre em caixa normal, nunca em caixa-alta.
- Números sempre com `font-variant-numeric: tabular-nums` (classe `.num`).

## Layout

Coluna única de no máximo 40rem (640 px), centralizada, com 16 px de margem lateral. Ritmo vertical em 4/8/12/16/24/32/48 px: mais espaço acima de um título de seção (32) do que abaixo (12). A barra de abas é fixa embaixo, com 68 px de altura mais a área segura do aparelho. O conteúdo reserva esse espaço no rodapé. Nenhuma grade de várias colunas, exceto a de miniaturas de posts (3 colunas) e a tabela de números.

## Elevation & Depth

Plano, com camadas de tom (névoa → papel). A única sombra é a do aviso flutuante (`0 6px 24px -12px`), que precisa se destacar sobre o conteúdo. A barra de abas usa papel translúcido com desfoque de 12 px para indicar que o conteúdo passa por baixo.
\nMovimento (etapa 18): resposta no toque é instantânea (fundo/opacidade, transição só na volta); o aviso entra subindo e sai descendo pelo mesmo caminho; com movimento reduzido tudo vira só esmaecer. Com transparência reduzida ou contraste alto, a barra de abas fica sólida.

## Shapes

- Raio de 14 px para blocos (faixa, listas, fichas). Raio de 8 px para campos e miniaturas. Pílula para botões, filtros e interruptor.
- Ondas: o único ornamento, desenhado em SVG (máscara) no canto da faixa, com 18% de opacidade na cor do estado. Também aparece no ícone do app.

## Components

- **Faixa de estado:** bloco largo, tom do estado, frase de estado + uma linha de detalhe. Quando há destino, ela vira um botão inteiro que leva à ação.
- **Botão:** pílula de 48 px, correnteza com texto claro. O secundário tem contorno de 1,5 px na cor de ação. Ao pressionar, encolhe para 0,98 de escala. Texto do botão = verbo da ação ("Reenviar", "Criar Regra"), que vira gerúndio enquanto processa ("Enviando…").
- **Lista:** papel, divisória de 1 px, itens de 56 px ou mais. Cada item tem quem (negrito), status com ícone à direita e uma linha de contexto em rótulo.
- **Status:** ícone Lucide (traço 2,5) + palavra na cor do estado: Enviado, Falhou, Na fila, Sem envio.
- **Interruptor:** 56 × 44 px de alvo, trilho na cor linha/correnteza, bolinha de papel com sombra curta (`0 1px 3px rgb(0 0 0 / .3)`, a segunda e última sombra do sistema).
- **Campo:** papel, borda de 1,5 px; no foco, a borda fica correnteza com halo de 3 px. O erro aparece abaixo, em falha e negrito, nomeando o problema.
- **Aviso flutuante:** faixa rio escura acima das abas. Quando há ação ("Desfazer"), ela vira link sublinhado e o aviso fica 6 s na tela.
- **Ícones:** Lucide, 18–22 px, traço padrão. Nada de emoji como ícone de interface.

## Do's and Don'ts

- **Faça:** uma frase de estado por vez, a pendência mais importante primeiro.
- **Faça:** cor só para dizer o estado; a ação principal em correnteza.
- **Faça:** textos em pt-BR com o vocabulário do GLOSSARY.md (Regra, Pedido, Palavra-chave).
- **Não faça:** cartões iguais em grade, métricas gigantes, gradientes, rótulos em caixa-alta acima de títulos.
- **Não faça:** usar laranja, grafite ou Montserrat (identidade da Engetécnica).
- **Não faça:** modal para confirmar. Confirme na própria linha ("Sim, reenviar 3 falhas" / "Cancelar") ou ofereça "Desfazer".
- **Não faça:** uma segunda peça expressiva competindo com a faixa de estado.
