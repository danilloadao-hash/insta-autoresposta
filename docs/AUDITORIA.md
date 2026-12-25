# Auditoria técnica (etapa 21, 2026-12-25)

**Nota: 19/20** (acessibilidade 5/5 · desempenho 5/5 · responsividade 5/5 · tema e preferências 4/5).

## Acessibilidade
axe-core 4 (WCAG 2.0/2.1 A e AA + boas práticas), em 390 px, nas telas Início (claro e escuro), Pedidos, Detalhe, Regras, Editor de Regra e Conta.

- Antes: 3 problemas no Início (tabela de Números com cabeçalhos sem linhas, cabeçalho vazio).
- Corrigido: linhas com `role="row"` e `display: contents` (visual idêntico), cabeçalho "Tipo" só para leitor de tela.
- Depois: **0 problemas** em todas as telas.
- Já garantido nas etapas anteriores: `lang="pt-BR"`, alvos de toque ≥ 44 px, foco visível, foco no 1º campo inválido, interruptores com nome fixo, avisos em `role="status"`.

## Desempenho
- JS 250 KB (≈ 78 KB comprimido), CSS 16 KB; fonte em subconjuntos carregados só quando usados (latin 85 KB).
- Arquivos com hash em cache imutável de 1 ano; `index.html` sem cache.
- Início para de consultar o servidor com a aba escondida.
- Sem bibliotecas de animação; só `transform`/`opacity`.

## Responsividade
- Conferido em 390 px e 1280 px (etapa 17); coluna de 40rem no celular e 48rem no computador; área segura do iPhone respeitada.

## Tema e preferências
- Modo escuro automático, movimento reduzido, transparência reduzida e contraste alto atendidos.
- −1: não há opção manual de tema no painel (segue só o aparelho).
