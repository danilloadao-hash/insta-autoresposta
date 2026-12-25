# Fluxo-Dev — insta-autoresposta

Iniciado: 2026-12-22 · Fase atual: 6

Legenda: [ ] pendente · [x] feito · [-] pulado (motivo)

## Fase 1 — Descoberta
- [x] 1 grilling — 2026-12-25, 18 decisões (ver BRIEFING.md)
- [x] 2 domain-modeling — 2026-12-25, GLOSSARY.md + ADRs 0001–0004
## Fase 2 — Arquitetura
- [x] 3 captain-software — 2026-12-25, ADRs 0005–0008
- [x] 4 codebase-design — 2026-12-25, docs/MODULOS.md
## Fase 3 — Experiência
- [x] 5 impeccable init — 2026-12-25, PRODUCT.md (celular, identidade fluxo-dev, só o dono)
- [x] 6 impeccable shape — 2026-12-25, docs/SHAPE.md confirmado
- [x] 7 design-everyday-things (fluxo) — 2026-12-25, 7→10/10 com 10 ajustes em SHAPE.md §8
## Fase 4 — Construção
- [x] 8 init (CLAUDE.md) — 2026-12-25, CLAUDE.md + git init (sem remoto ainda)
- [x] 9 tdd — 2026-12-25, 60 testes: casar, assinatura, atendimento, token, retenção
- [x] 10 frontend-design — 2026-12-25, identidade "correnteza" + painel React + servidor HTTP, adapters Meta/Telegram, login
- [x] 11 impeccable document — 2026-12-25, DESIGN.md "Correnteza"
## Fase 5 — Qualidade (por funcionalidade)
- [x] 12 simplify — 2026-12-25, 4 revisões; ~15 correções, 95 testes
- [x] 13 code-review + commit/push — 2026-12-25, high: 10 achados corrigidos, 110 testes
## Fase 6 — Fechamento da interface
- [x] 14 agent-browser (antes) — 2026-12-25, 17 capturas + 7 observações em docs/capturas/antes
- [x] 15 impeccable critique — 2026-12-25, 28/40; prioridades em docs/CRITICA.md
- [x] 16 impeccable clarify + harden
- [x] 17 impeccable adapt
- [x] 18 apple-design
- [x] 19 design-everyday-things (nota final)
## Fase 7 — Pré-publicação
- [x] 20 security-review
- [x] 21 impeccable audit
- [x] 22 agent-browser (ponta a ponta)
- [x] 23 impeccable polish → publicar
## Fase 8 — Manutenção
- [ ] 24 improve-codebase-architecture

## Registro
- 2026-12-22 — início — briefing em BRIEFING.md; dependências 12/12 OK
- 2026-12-25 — etapa 1 — grilling concluído, escopo fechado em BRIEFING.md
- 2026-12-25 — etapa 2 — glossário (14 termos) e 4 ADRs de negócio
- 2026-12-25 — etapa 3 — stack Node+SQLite, fila em tabela, webhook assinado, Caddy/systemd
- 2026-12-25 — etapa 4 — 6 módulos, 3 seams reais (Meta, Alertas, Relógio); banco não é seam
- 2026-12-25 — etapa 5 — PRODUCT.md
- 2026-12-25 — etapa 6 — 5 telas, abas inferiores; +alerta webhook 24 h, comentários sem envio, reenviar todas
- 2026-12-25 — etapa 7 — revisão de usabilidade: desfazer, avisos de modelo mental, validações
- 2026-12-25 — etapa 8 — CLAUDE.md, .gitignore, primeiro commit local (identidade pessoal)
- 2026-12-25 — etapa 9 — núcleo test-first (60 testes); achado: rodadas simultâneas da fila enviavam em dobro → execução única. Falta: servidor HTTP, adapters reais (Meta/Telegram), agendador, login (etapa 10)
- 2026-12-25 — etapa 10 — painel (Entrar, Início, Pedidos, Regras, Conta) + server/index.ts; 87 testes. Achado no teste real: hora da Meta em segundos descartava comentário do mesmo segundo da ligação → corrigido
- 2026-12-25 — etapa 11 — DESIGN.md com tokens e regras de uso
- 2026-12-25 — etapa 12 — utilitários compartilhados (tempo, estado, motivoDe, limites), módulo saude com testes, token.renovar, invariantes de Regra no módulo, hora em segundos na gravação
- 2026-12-25 — etapa 13 — corrigidos: paginação com empate, alertas de falha travados, alerta de token a cada hora, fila sem proteção a erro, recebimento não atômico, validade do token suposta, 'já respondido' após timeout, limite da Meta queimando tentativas, caminho de arquivo, bloqueio de login global. A confirmar no teste real: texto do erro 'já respondido' da Meta
- 2026-12-25 — etapa 14 — tour completo como usuário (celular, computador, escuro); observações em docs/capturas/antes/LEIA.md
- 2026-12-25 — etapa 15 — crítica dupla (design + detector): 28/40; P1 falha sem próximo passo e erro de token sem caminho; contraste 4,2:1 no vermelho de falha
- 2026-12-25 — etapa 16 — falhas com tipo (pessoa/token/janela) e orientação por pedido; Reenviar só quando adianta; Inicio com 'Ver falhas'; textos sem 'Toque para'; contraste da falha, placeholder e botão desabilitado. Ficam para a 17/18: foco no 1º campo inválido, textos da Conta (Telegram) e peso do teste ao vivo.
- 2026-12-25 — etapa 17 — filtros 44 px, caixa de mensagem cresce com o texto, coluna 48rem no computador e hover; pendências da 16: foco no 1º campo inválido + resumo único de erros, Telegram em linguagem simples, 'Trocar o token' recolhido, teste ao vivo com destaque, interruptor com nome fixo. Conferido no navegador (390 px e 1280 px).
- 2026-12-25 — etapa 18 — resposta no toque (fundo/opacidade instantâneos em itens, abas, filtros, voltar, faixa; touch-action sem atraso), aviso sai pelo mesmo caminho por onde entra, movimento reduzido vira só esmaecer, abas sólidas com transparência reduzida/contraste alto.
- 2026-12-25 — etapa 19 — nota 9/10 (docs/NOTA-INTUITIVIDADE.md); faixa agora diz 'N falhas para reenviar', alinhada à tabela.
- 2026-12-25 — etapa 20 — revisão manual (skill exige rodar dentro do repo): sem falhas graves; CSP + HSTS adicionados; riscos aceitos em docs/SEGURANCA.md.
- 2026-12-25 — etapa 21 — auditoria 19/20 (docs/AUDITORIA.md); axe 0 problemas em 7 telas após corrigir a tabela de Números.
- 2026-12-25 — etapa 22 — 16 passos de ponta a ponta com Meta falsa (docs/E2E.md); corrigidos: faixa com Regras desligadas e scroll-padding sob as abas.
- 2026-12-25 — etapa 23 — varredura visual de todas as telas (claro/escuro); erro da busca de posts ganhou Tentar de novo + Ir para Conta; DESIGN.md com sombras e movimento. Pronto para publicar (falta VPS + app na Meta).
- 2026-12-25 — PUBLICADO em https://insta.187.41.96.184.sslip.io (systemd insta-autoresposta, porta 3340 só local, dados /var/lib/insta-autoresposta, segredos /etc/insta-autoresposta.env, backup 03:35 com 14 dias). Atualizar: bash deploy/publicar.sh. Falta: app na Meta (APP_SECRET) e teste real.
