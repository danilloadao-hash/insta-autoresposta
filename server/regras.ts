import type { Banco } from './banco.ts'
import type { Escopo, RegraCasavel } from '../shared/casamento.ts'

export interface NovaRegra {
  palavra: string
  escopo: Escopo
  mensagem: string
  frasesPublicas: string[]
}

export interface Regra extends RegraCasavel, NovaRegra {}

interface Linha {
  id: number; palavra: string; escopo_tipo: 'todos' | 'post'; post_id: string | null
  mensagem: string; frases_publicas: string; ligada: number; ligada_em: number
}

const deLinha = (l: Linha): Regra => ({
  id: l.id,
  palavra: l.palavra,
  escopo: l.escopo_tipo === 'post' ? { tipo: 'post', postId: l.post_id! } : { tipo: 'todos' },
  mensagem: l.mensagem,
  frasesPublicas: JSON.parse(l.frases_publicas),
  ligada: l.ligada === 1,
  ligadaEm: l.ligada_em,
})

export function criarRegra(banco: Banco, r: NovaRegra, agora: number): Regra {
  const { lastInsertRowid } = banco
    .prepare(`INSERT INTO regras (palavra, escopo_tipo, post_id, mensagem, frases_publicas, ligada_em, criada_em)
              VALUES (?, ?, ?, ?, ?, ?, ?)`)
    .run(r.palavra, r.escopo.tipo, r.escopo.tipo === 'post' ? r.escopo.postId : null, r.mensagem,
      JSON.stringify(r.frasesPublicas), agora, agora)
  return obterRegra(banco, Number(lastInsertRowid))!
}

export function obterRegra(banco: Banco, id: number): Regra | null {
  const l = banco.prepare('SELECT * FROM regras WHERE id = ?').get(id) as Linha | undefined
  return l ? deLinha(l) : null
}

export function listarRegras(banco: Banco): Regra[] {
  return (banco.prepare('SELECT * FROM regras ORDER BY id').all() as unknown as Linha[]).map(deLinha)
}
