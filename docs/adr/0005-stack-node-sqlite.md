# Stack: React + Vite + Node puro + SQLite

Status: Aceita · Tipo: Reversível com custo

Mesma stack já operada na VPS (EngeAudit, EngeQualidade): React 19 + Vite + TypeScript no painel; servidor `node:http` sem framework; banco `node:sqlite` num arquivo; testes com Vitest. Volume esperado (centenas de Pedidos/mês) não justifica Postgres nem Redis. Sem PWA/offline: o painel é usado com internet e o trabalho real acontece no servidor.

Premissa: um único processo escreve no banco. Se virar multi-conta com muito volume, rever.
