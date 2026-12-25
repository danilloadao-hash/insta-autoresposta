/** Consultas só de leitura para o painel. Nenhuma regra de negócio aqui. */
import type { Banco } from './banco.ts'

const DIA = 24 * 3600 * 1000
const FUSO = -3 * 3600 * 1000 // America/Sao_Paulo (sem horário de verão)
export const inicioDoDia = (agora: number) => agora - ((((agora + FUSO) % DIA) + DIA) % DIA)

export interface ItemLista {
  tipo: 'pedido' | 'sem_envio'
  id: number
  pessoaUsuario: string
  comentarioTexto: string
  palavra: string
  postId: string
  status: 'na_fila' | 'enviado' | 'falhou' | 'sem_envio'
  motivo: string | null
  tentativas: number
  criadoEm: number
}

const SQL_LISTA = `
  SELECT 'pedido' AS tipo, p.id, p.pessoa_usuario AS pessoaUsuario, p.comentario_texto AS comentarioTexto,
         r.palavra, p.post_id AS postId, p.status, p.motivo, p.tentativas, p.criado_em AS criadoEm
  FROM pedidos p JOIN regras r ON r.id = p.regra_id
  UNION ALL
  SELECT 'sem_envio', s.id, s.pessoa_usuario, s.comentario_texto, r.palavra, s.post_id, 'sem_envio', s.motivo, 0, s.criado_em
  FROM sem_envio s JOIN regras r ON r.id = s.regra_id`

export function criarPainel(banco: Banco) {
  function numeros(desde: number) {
    return banco
      .prepare(`SELECT count(*) AS pedidos, coalesce(sum(status = 'enviado'), 0) AS enviados,
                       coalesce(sum(status = 'falhou'), 0) AS falhas
                FROM pedidos WHERE criado_em >= ?`)
      .get(desde) as { pedidos: number; enviados: number; falhas: number }
  }

  function lista(filtro: 'todos' | 'falhas', limite: number, antesDe?: number): ItemLista[] {
    const onde = [filtro === 'falhas' ? `status = 'falhou'` : '1', antesDe ? 'criadoEm < ?' : '1'].join(' AND ')
    const args = antesDe ? [antesDe, limite] : [limite]
    return banco.prepare(`SELECT * FROM (${SQL_LISTA}) WHERE ${onde} ORDER BY criadoEm DESC, id DESC LIMIT ?`)
      .all(...args) as unknown as ItemLista[]
  }

  function inicio(agora: number) {
    const { falhas } = banco.prepare(`SELECT count(*) AS falhas FROM pedidos WHERE status = 'falhou'`).get() as { falhas: number }
    const { fila } = banco.prepare(`SELECT count(*) AS fila FROM pedidos WHERE status = 'na_fila'`).get() as { fila: number }
    return {
      falhasPendentes: falhas,
      naFila: fila,
      hoje: numeros(inicioDoDia(agora)),
      seteDias: numeros(agora - 7 * DIA),
      ultimos: lista('todos', 5),
    }
  }

  function detalhe(tipo: 'pedido' | 'sem_envio', id: number) {
    const item = banco.prepare(`SELECT * FROM (${SQL_LISTA}) WHERE tipo = ? AND id = ?`).get(tipo, id) as ItemLista | undefined
    if (!item) return null
    if (tipo === 'sem_envio') return { ...item, mensagem: null, respostaPublica: null, enviadoEm: null, proximaTentativaEm: null }
    const extra = banco.prepare(`SELECT r.mensagem, p.resposta_publica AS respostaPublica, p.enviado_em AS enviadoEm,
                                        p.proxima_tentativa_em AS proximaTentativaEm
                                 FROM pedidos p JOIN regras r ON r.id = p.regra_id WHERE p.id = ?`).get(id) as object
    return { ...item, ...extra }
  }

  return { inicio, lista, detalhe }
}
