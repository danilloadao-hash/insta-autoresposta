# Brief das telas — painel (impeccable shape)

Status: CONFIRMADO 2026-12-25 (incl. alerta webhook 24 h, comentários sem envio na lista, reenviar todas) · Modo: Operate (tarefa rápida, no celular)

## 1. Job e público
Só o Administrador, no celular, em momentos curtos (logo após postar um Reels, ou ao receber Alerta no Telegram).
Pergunta que o painel responde em 2 segundos: **"Está funcionando? Tenho algo a fazer?"**

## 2. Resultado
Sucesso = abrir, ver "tudo certo" ou a ação pendente, resolver com um toque, fechar.

## 3. Direção
Mundo visual próprio do fluxo-dev, a ser definido na etapa 10 (frontend-design); nada da Engetécnica.
Tese de interação: **barra de abas inferior** (alcance do polegar) com 3 destinos + tela de detalhes.

## 4. Telas
1. **Entrar**: senha única (sem campo de usuário); bloqueio temporário após tentativas → mensagem com o tempo de espera.
2. **Início** (aba 1)
   - Faixa de estado no topo: "Tudo certo" / "3 envios falharam" / "Token vence em 5 dias" / "Webhook sem eventos há 24 h".
   - Se houver falhas: botão "Reenviar todas as falhas".
   - Números de hoje e dos 7 dias: pedidos, enviados, falhas.
   - Últimos 5 Pedidos.
3. **Pedidos** (aba 2): lista mais recente primeiro (@pessoa, Regra, post, hora, Status); filtro Todos/Falhas;
   toque abre o detalhe: comentário original, o que foi enviado, histórico das tentativas com motivo em português, botão Reenviar.
   Comentários que não geraram envio aparecem com o motivo ("já recebeu por esta Regra", "fora dos 7 dias").
4. **Regras** (aba 3): cartões com palavra, escopo, liga/desliga direto no cartão e contagem de envios.
   Editar/criar: Palavra-chave, Escopo (todos os posts / escolher post pela miniatura), Mensagem, frases públicas (lista), **campo "testar um comentário"** que mostra na hora se casaria.
5. **Conta** (no ícone do topo): conta conectada, validade do Token, botão "Renovar agora", teste do Telegram, sair.

## 5. Estados e faixas
- Primeiro uso: sem Regra → Início convida a criar a primeira; sem Token → passo a passo de conexão.
- Volume típico: 0–50 Pedidos/dia; pico em dia de Reels viral até ~1.000 (lista paginada).
- Mensagem: até 1.000 caracteres (limite da Meta), com contador.
- Erros de rede no painel: aviso discreto + tentar de novo; nunca perder o que foi digitado na Regra.

## 6. Layout
Celular primeiro (360 px); no computador, a mesma coluna centralizada com até ~640 px. Alvos de toque ≥ 44 px.

## 7. Fora de escopo (v1)
Gráficos, vários usuários, exigir seguir, cartões com botão, modo escuro manual (segue o sistema), offline.

## 8. Revisão de usabilidade (design-everyday-things, 2026-12-25)

Nota do plano original: **7/10**. Faltavam: recuperação de erro (−2) e restrições na Regra (−1).

Ajustes incorporados (nota após ajustes: **10/10** no papel; reavaliar na etapa 19 com o app rodando):

| # | Problema | Princípio | Ajuste |
|---|---|---|---|
| 1 | Desligar uma Regra por toque acidental no cartão | Erro de ação | Interruptor com aviso "Regra desligada. **Desfazer**" por 6 s |
| 2 | Quem pensa que desligar só "pausa" espera receber depois | Modelo mental (ADR 0004) | Ao desligar: "Comentários feitos enquanto estiver desligada não serão respondidos" |
| 3 | Editar a Mensagem e achar que quem já recebeu vai receber a nova | Modelo mental (ADR 0002) | Aviso fixo no editor: "Vale só para os próximos pedidos" |
| 4 | Palavra-chave vazia, com espaço, ou igual à de outra Regra ligada no mesmo escopo | Restrição | Validação na hora: uma palavra só; conflito bloqueia salvar e mostra qual Regra conflita |
| 5 | Mensagem acima de 1.000 caracteres ou sem frases públicas | Restrição | Contador que fica vermelho e bloqueia salvar; mínimo de 1 frase pública |
| 6 | "Reenviar todas" disparado sem querer | Ação em massa | Botão mostra a quantidade ("Reenviar 3 falhas") e confirma na própria faixa, sem modal |
| 7 | Faixa de estado que só informa | Mapeamento | Tocar na faixa leva direto à ação (falhas → Pedidos filtrados; token → Conta) |
| 8 | Motivos técnicos ("private reply window expired") | Feedback | Motivos sempre em português e com o que fazer: "Comentário com mais de 7 dias; a Meta não deixa mais responder no direct" |
| 9 | Tocar em Reenviar/Renovar e não saber se pegou | Feedback | Botão muda para "Enviando…" na hora e o Status do item é atualizado sem recarregar a tela |
| 10 | Sair do editor com alteração não salva | Preservar trabalho | Rascunho mantido localmente + aviso ao sair |
