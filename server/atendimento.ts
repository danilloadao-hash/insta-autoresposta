import type { Banco } from './banco.ts'
import { casar, type Comentario } from '../shared/casamento.ts'
import { ErroMeta, type Alertas, type Meta } from './meta.ts'
import { listarRegras, obterRegra } from './regras.ts'

export interface EventoComentario extends Comentario {
  autorUsuario: string
}

export type StatusPedido = 'na_fila' | 'enviado' | 'falhou'

export interface Pedido {
  id: number
  regraId: number
  pessoaUsuario: string
  comentarioTexto: string
  postId: string
  status: StatusPedido
  tentativas: number
  motivo: string | null
  criadoEm: number
}

export type ResultadoRecebimento =
  | { resultado: 'pedido' | 'ignorado' | 'duplicado' }
  | { resultado: 'sem_envio'; motivo: string }

export interface SemEnvio {
  id: number
  regraId: number
  pessoaUsuario: string
  comentarioTexto: string
  postId: string
  motivo: string
  criadoEm: number
}

const MOTIVO_JA_RECEBEU = 'Já recebeu por esta Regra'
const MOTIVO_JANELA = 'Comentário com mais de 7 dias; a Meta não deixa mais responder no direct'
const MOTIVO_GENERICO = 'Falha de comunicação com o Instagram'
const MIN = 60_000
/** A Meta só aceita Resposta privada até 7 dias depois do Comentário. */
const JANELA_RESPOSTA_PRIVADA = 7 * 24 * 60 * MIN
/** Espera antes de cada nova tentativa; acabou a lista, o Pedido falha. */
const ESPERAS = [MIN, 5 * MIN, 30 * MIN]

const traduzir = (erro: unknown) =>
  erro instanceof ErroMeta ? { motivo: erro.message, definitivo: erro.definitivo } : { motivo: MOTIVO_GENERICO, definitivo: false }

/** contaId: a conta conectada (pode ser lida na hora, pois muda ao conectar). */
interface Deps { banco: Banco; meta: Meta; alertas: Alertas; contaId: string | (() => string) }

export function criarAtendimento({ banco, meta, alertas, contaId }: Deps) {
  function receber(e: EventoComentario, agora: number): ResultadoRecebimento {
    const novo = banco.prepare('INSERT OR IGNORE INTO comentarios (id, recebido_em) VALUES (?, ?)').run(e.id, agora)
    if (novo.changes === 0) return { resultado: 'duplicado' }
    const regra = casar(e, listarRegras(banco), typeof contaId === 'function' ? contaId() : contaId)
    if (!regra) return { resultado: 'ignorado' }
    const jaTem = banco.prepare('SELECT 1 FROM pedidos WHERE pessoa_id = ? AND regra_id = ?').get(e.autorId, regra.id)
    if (jaTem) return semEnvioPor(e, regra.id, MOTIVO_JA_RECEBEU, agora)
    banco.prepare(`INSERT INTO pedidos (regra_id, pessoa_id, pessoa_usuario, comentario_id, comentario_texto,
                     comentado_em, post_id, status, proxima_tentativa_em, criado_em)
                   VALUES (?, ?, ?, ?, ?, ?, ?, 'na_fila', ?, ?)`)
      .run(regra.id, e.autorId, e.autorUsuario, e.id, e.texto, e.criadoEm, e.postId, agora, agora)
    return { resultado: 'pedido' }
  }

  function semEnvioPor(e: EventoComentario, regraId: number, motivo: string, agora: number): ResultadoRecebimento {
    banco.prepare(`INSERT INTO sem_envio (regra_id, pessoa_id, pessoa_usuario, comentario_texto, post_id, motivo, criado_em)
                   VALUES (?, ?, ?, ?, ?, ?, ?)`).run(regraId, e.autorId, e.autorUsuario, e.texto, e.postId, motivo, agora)
    return { resultado: 'sem_envio', motivo }
  }

  let rodadaEmAndamento: Promise<void> | null = null

  /**
   * Envia os Pedidos vencidos da fila. Nunca lança: falhas viram tentativa agendada ou status "falhou".
   * Uma rodada por vez: chamada durante outra rodada espera a que está em andamento.
   */
  function processarFila(agora: number): Promise<void> {
    rodadaEmAndamento ??= rodada(agora).finally(() => (rodadaEmAndamento = null))
    return rodadaEmAndamento
  }

  async function rodada(agora: number) {
    const vencidos = banco
      .prepare(`SELECT id, regra_id, comentario_id, comentado_em, tentativas FROM pedidos
                WHERE status = 'na_fila' AND proxima_tentativa_em <= ? ORDER BY id`)
      .all(agora) as { id: number; regra_id: number; comentario_id: string; comentado_em: number; tentativas: number }[]
    for (const p of vencidos) {
      if (agora - p.comentado_em > JANELA_RESPOSTA_PRIVADA) {
        falhar(p.id, p.tentativas, MOTIVO_JANELA)
        continue
      }
      const regra = obterRegra(banco, p.regra_id)!
      const tentativa = p.tentativas + 1
      try {
        await meta.respostaPrivada(p.comentario_id, regra.mensagem)
      } catch (erro) {
        const { motivo, definitivo } = traduzir(erro)
        const espera = ESPERAS[tentativa - 1]
        if (definitivo || espera === undefined) falhar(p.id, tentativa, motivo)
        else
          banco.prepare('UPDATE pedidos SET tentativas = ?, motivo = ?, proxima_tentativa_em = ? WHERE id = ?')
            .run(tentativa, motivo, agora + espera, p.id)
        continue
      }
      banco.prepare(`UPDATE pedidos SET status = 'enviado', enviado_em = ?, tentativas = ?, motivo = NULL,
                       proxima_tentativa_em = NULL WHERE id = ?`).run(agora, tentativa, p.id)
      // Resposta pública é bônus: se falhar, o Pedido continua enviado
      const frase = proximaFrase(regra.id, regra.frasesPublicas)
      try {
        await meta.respostaPublica(p.comentario_id, frase)
        banco.prepare('UPDATE pedidos SET resposta_publica = ? WHERE id = ?').run(frase, p.id)
      } catch {
        /* registrado como resposta_publica = NULL */
      }
    }
    await avisarFalhas()
  }

  function falhar(id: number, tentativas: number, motivo: string) {
    banco.prepare(`UPDATE pedidos SET status = 'falhou', tentativas = ?, motivo = ?, proxima_tentativa_em = NULL WHERE id = ?`)
      .run(tentativas, motivo, id)
  }

  /** Um Alerta quando surgem falhas; não repete enquanto houver falhas pendentes. */
  async function avisarFalhas() {
    const { n } = banco.prepare(`SELECT count(*) AS n FROM pedidos WHERE status = 'falhou'`).get() as { n: number }
    const avisado = banco.prepare(`SELECT 1 FROM estado WHERE chave = 'alerta_falhas'`).get()
    if (n === 0) {
      banco.prepare(`DELETE FROM estado WHERE chave = 'alerta_falhas'`).run()
      return
    }
    if (avisado) return
    banco.prepare(`INSERT INTO estado (chave, valor) VALUES ('alerta_falhas', '1')`).run()
    await alertas.enviar(
      `${n} ${n === 1 ? 'envio falhou' : 'envios falharam'}. Abra o painel para ver o motivo e reenviar.`,
    ).catch(() => {})
  }

  function reenviar(pedidoId: number, agora: number): boolean {
    const r = banco.prepare(`UPDATE pedidos SET status = 'na_fila', tentativas = 0, motivo = NULL, proxima_tentativa_em = ?
                             WHERE id = ? AND status = 'falhou'`).run(agora, pedidoId)
    return r.changes > 0
  }

  function reenviarFalhas(agora: number): number {
    const r = banco.prepare(`UPDATE pedidos SET status = 'na_fila', tentativas = 0, motivo = NULL, proxima_tentativa_em = ?
                             WHERE status = 'falhou'`).run(agora)
    return Number(r.changes)
  }

  /** rodízio: devolve a frase da vez e avança o ponteiro da Regra */
  function proximaFrase(regraId: number, frases: string[]): string {
    const { proxima_frase: i } = banco.prepare('SELECT proxima_frase FROM regras WHERE id = ?').get(regraId) as { proxima_frase: number }
    banco.prepare('UPDATE regras SET proxima_frase = ? WHERE id = ?').run((i + 1) % frases.length, regraId)
    return frases[i % frases.length]
  }

  function semEnvio(): SemEnvio[] {
    return banco
      .prepare(`SELECT id, regra_id AS regraId, pessoa_usuario AS pessoaUsuario, comentario_texto AS comentarioTexto,
                       post_id AS postId, motivo, criado_em AS criadoEm
                FROM sem_envio ORDER BY id DESC`)
      .all() as unknown as SemEnvio[]
  }

  function pedidos(): Pedido[] {
    return banco
      .prepare(`SELECT id, regra_id AS regraId, pessoa_usuario AS pessoaUsuario, comentario_texto AS comentarioTexto,
                       post_id AS postId, status, tentativas, motivo, criado_em AS criadoEm
                FROM pedidos ORDER BY id DESC`)
      .all() as unknown as Pedido[]
  }

  return { receber, processarFila, reenviar, reenviarFalhas, pedidos, semEnvio }
}
