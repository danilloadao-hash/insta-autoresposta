export type Escopo = { tipo: 'todos' } | { tipo: 'post'; postId: string }

export interface RegraCasavel {
  id: number
  palavra: string
  escopo: Escopo
  ligada: boolean
  /** instante (ms) em que a Regra foi ligada pela última vez */
  ligadaEm: number
}

export interface Comentario {
  id: string
  texto: string
  autorId: string
  postId: string
  /** preenchido quando é resposta a outro comentário */
  paiId: string | null
  criadoEm: number
}

/** minúsculas, sem acento */
export const normalizar = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

/** palavras do texto: sequências de letras/dígitos (pontuação, emoji e # separam) */
const palavras = (t: string) => normalizar(t).split(/[^\p{L}\p{N}]+/u).filter(Boolean)

/**
 * A Regra que este Comentário dispara, ou null.
 * Ignora comentário da própria conta, resposta a comentário, Regra desligada e comentário anterior à ligação.
 * Desempate: Regra de um post vence a de todos os posts; depois, a de menor id.
 */
export function casar<R extends RegraCasavel>(c: Comentario, regras: R[], contaId: string): R | null {
  if (c.autorId === contaId || c.paiId !== null) return null
  const doTexto = new Set(palavras(c.texto))
  const candidatas = regras.filter(
    (r) =>
      r.ligada &&
      c.criadoEm >= Math.floor(r.ligadaEm / 1000) * 1000 && // a Meta informa a hora em segundos
      (r.escopo.tipo === 'todos' || r.escopo.postId === c.postId) &&
      doTexto.has(normalizar(r.palavra)),
  )
  const peso = (r: R) => (r.escopo.tipo === 'post' ? 0 : 1)
  return candidatas.sort((a, b) => peso(a) - peso(b) || a.id - b.id)[0] ?? null
}
