import type { Banco } from './banco.ts'
import { casar, type Comentario } from '../shared/casamento.ts'
import { ErroMeta, motivoDe, type Alertas, type Meta } from './meta.ts'
import { DIA, HORA, MIN } from '../shared/tempo.ts'
import { gravarEstado, lerEstado } from './banco.ts'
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
/** A Meta só aceita Resposta privada até 7 dias depois do Comentário. */
export const JANELA_RESPOSTA_PRIVADA = 7 * DIA
/** Espera antes de cada nova tentativa; acabou a lista, o Pedido falha. */
const ESPERAS = [MIN, 5 * MIN, 30 * MIN]
/** Quando a Meta limita a conta (janela de 1 h), a fila inteira espera. */
const PAUSA_LIMITE = HORA

const traduzir = (erro: unknown) => ({
  motivo: motivoDe(erro),
  definitivo: erro instanceof ErroMeta && erro.definitivo,
  tipo: erro instanceof ErroMeta ? erro.tipo : null,
})

/** contaId: lê a conta conectada na hora (ela muda ao conectar). */
interface Deps { banco: Banco; meta: Meta; alertas: Alertas; contaId: () => string }

export function criarAtendimento({ banco, meta, alertas, contaId }: Deps) {
  /** Atômico: se algo falhar, nada fica gravado e o reenvio da Meta é processado do zero. */
  function receber(e: EventoComentario, agora: number): ResultadoRecebimento {
    banco.exec('BEGIN')
    try {
      const r = registrar(e, agora)
      banco.exec('COMMIT')
      return r
    } catch (erro) {
      banco.exec('ROLLBACK')
      throw erro
    }
  }

  function registrar(e: EventoComentario, agora: number): ResultadoRecebimento {
    const novo = banco.prepare('INSERT OR IGNORE INTO comentarios (id, recebido_em) VALUES (?, ?)').run(e.id, agora)
    if (novo.changes === 0) return { resultado: 'duplicado' }
    const regra = casar(e, listarRegras(banco), contaId())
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
      try {
        if ((await enviar(p, agora)) === 'pausar') break
      } catch (erro) {
        console.error('[fila] erro inesperado no Pedido', p.id, erro) // segue para os demais
      }
    }
    await avisarFalhas(agora).catch((erro) => console.error('[fila] aviso de falhas', erro))
  }

  type Vencido = { id: number; regra_id: number; comentario_id: string; comentado_em: number; tentativas: number }

  /** Um Pedido da fila. 'pausar' = a Meta limitou a conta: a rodada para e tudo espera 1 h. */
  async function enviar(p: Vencido, agora: number): Promise<'ok' | 'pausar'> {
    if (agora - p.comentado_em > JANELA_RESPOSTA_PRIVADA) {
      falhar(p.id, p.tentativas, MOTIVO_JANELA, 'janela')
      return 'ok'
    }
    const regra = obterRegra(banco, p.regra_id)
    if (!regra) {
      falhar(p.id, p.tentativas, 'A Regra deste pedido não existe mais')
      return 'ok'
    }
    const tentativa = p.tentativas + 1
    try {
      await meta.respostaPrivada(p.comentario_id, regra.mensagem)
    } catch (erro) {
      const { motivo, definitivo, tipo } = traduzir(erro)
      if (tipo === 'limite') {
        // sem gastar tentativa: o limite é da conta, não deste Pedido
        banco.prepare(`UPDATE pedidos SET motivo = ?, proxima_tentativa_em = ? WHERE status = 'na_fila' AND proxima_tentativa_em <= ?`)
          .run(motivo, agora + PAUSA_LIMITE, agora)
        return 'pausar'
      }
      // a tentativa anterior deu timeout mas chegou: a Meta recusa a segunda resposta
      if (!(tipo === 'ja_respondido' && p.tentativas > 0)) {
        const espera = ESPERAS[tentativa - 1]
        if (definitivo || espera === undefined) falhar(p.id, tentativa, motivo, tipo === 'pessoa' || tipo === 'token' ? tipo : null)
        else
          banco.prepare('UPDATE pedidos SET tentativas = ?, motivo = ?, proxima_tentativa_em = ? WHERE id = ?')
            .run(tentativa, motivo, agora + espera, p.id)
        return 'ok'
      }
    }
    banco.prepare(`UPDATE pedidos SET status = 'enviado', enviado_em = ?, tentativas = ?, motivo = NULL,
                     proxima_tentativa_em = NULL WHERE id = ?`).run(agora, tentativa, p.id)
    // Resposta pública é bônus: se falhar, o Pedido continua enviado
    try {
      const frase = proximaFrase(regra.id, regra.frasesPublicas)
      await meta.respostaPublica(p.comentario_id, frase)
      banco.prepare('UPDATE pedidos SET resposta_publica = ? WHERE id = ?').run(frase, p.id)
    } catch {
      /* registrado como resposta_publica = NULL */
    }
    return 'ok'
  }

  /** tipoFalha: 'pessoa' e 'janela' não têm reenvio; 'token' e null (temporária esgotada) têm, dentro da janela. */
  function falhar(id: number, tentativas: number, motivo: string, tipoFalha: 'pessoa' | 'token' | 'janela' | null = null) {
    banco.prepare(`UPDATE pedidos SET status = 'falhou', tentativas = ?, motivo = ?, tipo_falha = ?, proxima_tentativa_em = NULL WHERE id = ?`)
      .run(tentativas, motivo, tipoFalha, id)
  }

  /**
   * Avisa sobre falhas novas (Pedidos ainda não avisados), no máximo uma vez por hora.
   * As falhas da mesma hora entram juntas no próximo aviso.
   */
  async function avisarFalhas(agora: number) {
    const ultimo = lerEstado<{ ateId: number; em: number }>(banco, 'alerta_falhas') ?? { ateId: 0, em: -Infinity }
    if (agora - ultimo.em < HORA) return
    const { n, maior } = banco.prepare(`SELECT count(*) AS n, max(id) AS maior FROM pedidos WHERE status = 'falhou' AND id > ?`)
      .get(ultimo.ateId) as { n: number; maior: number | null }
    if (n === 0) return
    gravarEstado(banco, 'alerta_falhas', { ateId: maior, em: agora })
    await alertas.enviar(
      `${n} ${n === 1 ? 'envio falhou' : 'envios falharam'}. Abra o painel para ver o motivo e reenviar.`,
    ).catch(() => {})
  }

  /** Falhou, ainda na janela de 7 dias, e o motivo admite reenvio. `?1` = agora. */
  const REENVIAVEL = `status = 'falhou' AND coalesce(tipo_falha, '') NOT IN ('pessoa', 'janela')
                      AND ?1 - comentado_em <= ${JANELA_RESPOSTA_PRIVADA}`

  /** Volta para a fila, do zero, os Pedidos que ainda podem ser reenviados. Devolve quantos voltaram. */
  const REABRIR = `UPDATE pedidos SET status = 'na_fila', tentativas = 0, motivo = NULL, tipo_falha = NULL, proxima_tentativa_em = ?1
                   WHERE ${REENVIAVEL}`
  const reenviar = (pedidoId: number, agora: number) => banco.prepare(REABRIR + ' AND id = ?2').run(agora, pedidoId).changes > 0
  const reenviarFalhas = (agora: number) => Number(banco.prepare(REABRIR).run(agora).changes)
  const podeReenviar = (pedidoId: number, agora: number) =>
    !!banco.prepare(`SELECT 1 FROM pedidos WHERE ${REENVIAVEL} AND id = ?2`).get(agora, pedidoId)

  /** O que o Administrador pode fazer com um Pedido que falhou (texto pronto para a tela). */
  function orientacao(pedidoId: number, agora: number): { texto: string; irPara: 'conta' | null } | null {
    const p = banco.prepare('SELECT status, tipo_falha AS tipo, comentado_em AS em FROM pedidos WHERE id = ?')
      .get(pedidoId) as { status: string; tipo: string | null; em: number } | undefined
    if (p?.status !== 'falhou') return null
    const prazo = new Date(p.em + JANELA_RESPOSTA_PRIVADA)
      .toLocaleDateString('pt-BR', { day: 'numeric', month: 'short', timeZone: 'America/Sao_Paulo' })
    if (p.tipo === 'janela' || agora - p.em > JANELA_RESPOSTA_PRIVADA)
      return { texto: 'Passaram os 7 dias em que a Meta permite responder no direct. Não há como reenviar.', irPara: null }
    if (p.tipo === 'pessoa')
      return { texto: 'Reenviar não resolve: a pessoa bloqueou mensagens ou restringiu quem pode falar com ela.', irPara: null }
    if (p.tipo === 'token') return { texto: `Reconecte a conta e depois reenvie. Dá para reenviar até ${prazo}`, irPara: 'conta' }
    return { texto: `Dá para reenviar até ${prazo}`, irPara: null }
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

  return { receber, processarFila, reenviar, reenviarFalhas, podeReenviar, orientacao, pedidos, semEnvio }
}
