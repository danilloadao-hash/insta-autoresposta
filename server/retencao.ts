import type { Banco } from './banco.ts'

/** Dados de Pessoas ficam no máximo 90 dias (ADR 0003). */
const RETENCAO = 90 * 24 * 3600 * 1000

export interface Totais { regraId: number; postId: string; pedidos: number; enviados: number; falhas: number }

export function criarRetencao(banco: Banco) {
  /** Apaga Pedidos concluídos, comentários sem envio e IDs de comentário com mais de 90 dias, guardando só os totais. */
  function purgar(agora: number) {
    const limite = agora - RETENCAO
    banco.exec('BEGIN')
    try {
      banco.prepare(`INSERT INTO contadores (regra_id, post_id, pedidos, enviados, falhas)
                     SELECT regra_id, post_id, count(*), sum(status = 'enviado'), sum(status = 'falhou')
                     FROM pedidos WHERE status != 'na_fila' AND criado_em < ? GROUP BY regra_id, post_id
                     ON CONFLICT (regra_id, post_id) DO UPDATE SET
                       pedidos = pedidos + excluded.pedidos,
                       enviados = enviados + excluded.enviados,
                       falhas = falhas + excluded.falhas`).run(limite)
      banco.prepare(`DELETE FROM pedidos WHERE status != 'na_fila' AND criado_em < ?`).run(limite)
      banco.prepare('DELETE FROM sem_envio WHERE criado_em < ?').run(limite)
      banco.prepare('DELETE FROM comentarios WHERE recebido_em < ?').run(limite)
      banco.exec('COMMIT')
    } catch (e) {
      banco.exec('ROLLBACK')
      throw e
    }
  }

  /** Totais de todos os tempos por Regra e post: o que já foi limpo + o que ainda está guardado. */
  function totais(): Totais[] {
    return banco
      .prepare(`SELECT regra_id AS regraId, post_id AS postId,
                       sum(pedidos) AS pedidos, sum(enviados) AS enviados, sum(falhas) AS falhas
                FROM (
                  SELECT regra_id, post_id, pedidos, enviados, falhas FROM contadores
                  UNION ALL
                  SELECT regra_id, post_id, 1, status = 'enviado', status = 'falhou' FROM pedidos
                )
                GROUP BY regra_id, post_id ORDER BY regra_id, post_id`)
      .all() as unknown as Totais[]
  }

  /** Enviados de todos os tempos por Regra (o que já foi limpo + o guardado). */
  function enviadosPorRegra(): Map<number, number> {
    const linhas = banco
      .prepare(`SELECT regra_id AS id, sum(enviados) AS n FROM (
                  SELECT regra_id, enviados FROM contadores
                  UNION ALL SELECT regra_id, status = 'enviado' FROM pedidos
                ) GROUP BY regra_id`)
      .all() as { id: number; n: number }[]
    return new Map(linhas.map((l) => [l.id, l.n]))
  }

  return { purgar, totais, enviadosPorRegra }
}
