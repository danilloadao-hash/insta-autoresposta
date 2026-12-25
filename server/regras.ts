import type { Banco } from './banco.ts'
import { normalizar, type Escopo, type RegraCasavel } from '../shared/casamento.ts'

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

/** A Meta informa a hora do Comentário em segundos: o instante de ligação é gravado na mesma precisão. */
const emSegundos = (ms: number) => Math.floor(ms / 1000) * 1000

const limparFrases = (frases: string[]) => frases.map((f) => f.trim()).filter(Boolean)

export function criarRegra(banco: Banco, r: NovaRegra, agora: number): Regra {
  const { lastInsertRowid } = banco
    .prepare(`INSERT INTO regras (palavra, escopo_tipo, post_id, mensagem, frases_publicas, ligada_em, criada_em)
              VALUES (?, ?, ?, ?, ?, ?, ?)`)
    .run(r.palavra.trim(), r.escopo.tipo, r.escopo.tipo === 'post' ? r.escopo.postId : null, r.mensagem,
      JSON.stringify(limparFrases(r.frasesPublicas)), emSegundos(agora), agora)
  return obterRegra(banco, Number(lastInsertRowid))!
}

export function obterRegra(banco: Banco, id: number): Regra | null {
  const l = banco.prepare('SELECT * FROM regras WHERE id = ?').get(id) as Linha | undefined
  return l ? deLinha(l) : null
}

export function listarRegras(banco: Banco): Regra[] {
  return (banco.prepare('SELECT * FROM regras ORDER BY id').all() as unknown as Linha[]).map(deLinha)
}

export type ErrosRegra = Partial<Record<'palavra' | 'mensagem' | 'frasesPublicas' | 'escopo', string>>

import { LIMITE_MENSAGEM } from '../shared/limites.ts'
export { LIMITE_MENSAGEM }

/** Erros por campo, em português; objeto vazio = pode salvar. `idAtual` = Regra em edição (não conflita consigo). */
export function validarRegra(banco: Banco, r: NovaRegra, idAtual?: number): ErrosRegra {
  const erros: ErrosRegra = {}
  const palavra = r.palavra.trim()
  if (!palavra) erros.palavra = 'Escreva a palavra-chave'
  else if (/\s/.test(palavra)) erros.palavra = 'Use uma palavra só, sem espaços'
  else if (!/^[\p{L}\p{N}]+$/u.test(palavra)) erros.palavra = 'Use só letras e números'
  else {
    const conflito = listarRegras(banco).find(
      (o) =>
        o.id !== idAtual && o.ligada && normalizar(o.palavra) === normalizar(palavra) &&
        o.escopo.tipo === r.escopo.tipo && (o.escopo.tipo === 'todos' || (r.escopo.tipo === 'post' && o.escopo.postId === r.escopo.postId)),
    )
    if (conflito) erros.palavra = `Já existe uma Regra ligada com esta palavra (#${conflito.id})`
  }
  if (!r.mensagem.trim()) erros.mensagem = 'Escreva a mensagem do direct'
  else if (r.mensagem.length > LIMITE_MENSAGEM) erros.mensagem = `A mensagem passou de ${LIMITE_MENSAGEM.toLocaleString('pt-BR')} caracteres`
  if (!r.frasesPublicas.some((f) => f.trim())) erros.frasesPublicas = 'Escreva ao menos uma resposta pública'
  if (r.escopo.tipo === 'post' && !r.escopo.postId) erros.escopo = 'Escolha o post'
  return erros
}

export function atualizarRegra(banco: Banco, id: number, r: NovaRegra) {
  banco.prepare(`UPDATE regras SET palavra = ?, escopo_tipo = ?, post_id = ?, mensagem = ?, frases_publicas = ?,
                   proxima_frase = 0 WHERE id = ?`)
    .run(r.palavra.trim(), r.escopo.tipo, r.escopo.tipo === 'post' ? r.escopo.postId : null, r.mensagem,
      JSON.stringify(limparFrases(r.frasesPublicas)), id)
}

/**
 * Ligar grava o instante: comentários feitos enquanto esteve desligada não serão respondidos (ADR 0004).
 * Recusa ligar se outra Regra ligada usa a mesma palavra no mesmo Escopo; devolve o motivo, ou null.
 */
export function ligarRegra(banco: Banco, id: number, ligada: boolean, agora: number): string | null {
  if (!ligada) {
    banco.prepare('UPDATE regras SET ligada = 0 WHERE id = ?').run(id)
    return null
  }
  const r = obterRegra(banco, id)
  const conflito = r && validarRegra(banco, r, id).palavra
  if (conflito) return conflito
  banco.prepare('UPDATE regras SET ligada = 1, ligada_em = ? WHERE id = ? AND ligada = 0').run(emSegundos(agora), id)
  return null
}

export const algumaRegra = (banco: Banco) => !!banco.prepare('SELECT 1 FROM regras LIMIT 1').get()
export const algumaLigada = (banco: Banco) => !!banco.prepare('SELECT 1 FROM regras WHERE ligada = 1 LIMIT 1').get()
