/** Consultas só de leitura para o painel. Nenhuma regra de negócio aqui. */
import type { Banco } from './banco.ts'
import { DIA, HORA } from '../shared/tempo.ts'
import { JANELA_RESPOSTA_PRIVADA } from './atendimento.ts'

const FUSO = -3 * HORA // America/Sao_Paulo (sem horário de verão)
export const inicioDoDia = (agora: number) => agora - ((((agora + FUSO) % DIA) + DIA) % DIA)

export interface Cursor { criadoEm: number; tipo: 'pedido' | 'sem_envio'; id: number }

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

  /** Ordem estável (criadoEm, tipo, id) decrescente; o cursor é o último item da página anterior. */
  function lista(filtro: 'todos' | 'falhas', limite: number, antes?: Cursor): ItemLista[] {
    const filtros = [filtro === 'falhas' ? `status = 'falhou'` : '1']
    const args: (number | string)[] = []
    if (antes) {
      filtros.push('(criadoEm < ? OR (criadoEm = ? AND (tipo < ? OR (tipo = ? AND id < ?))))')
      args.push(antes.criadoEm, antes.criadoEm, antes.tipo, antes.tipo, antes.id)
    }
    return banco.prepare(`SELECT * FROM (${SQL_LISTA}) WHERE ${filtros.join(' AND ')}
                          ORDER BY criadoEm DESC, tipo DESC, id DESC LIMIT ?`)
      .all(...args, limite) as unknown as ItemLista[]
  }

  function inicio(agora: number) {
    const pendentes = banco
      .prepare(`SELECT coalesce(sum(status = 'falhou' AND coalesce(tipo_falha, '') NOT IN ('pessoa', 'janela') AND ? - comentado_em <= ?), 0) AS falhasPendentes,
                       coalesce(sum(status = 'na_fila'), 0) AS naFila FROM pedidos`)
      .get(agora, JANELA_RESPOSTA_PRIVADA) as { falhasPendentes: number; naFila: number }
    return {
      ...pendentes,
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
