import { describe, expect, it } from 'vitest'
import { criarRetencao } from '../server/retencao.ts'
import { ErroMeta } from '../server/meta.ts'
import { cenario, DIA, evento } from './apoio.ts'

async function comHistorico() {
  const c = cenario()
  const r = c.regra()
  const retencao = criarRetencao(c.banco)
  c.meta.falhasPrivada = [new ErroMeta('bloqueado', true)]
  c.atendimento.receber(evento('fluxo', { autorId: 'p1', criadoEm: 0 }), 0) // falha
  c.atendimento.receber(evento('fluxo', { autorId: 'p2', criadoEm: 0 }), 0) // enviado
  c.atendimento.receber(evento('fluxo', { autorId: 'p2', criadoEm: 0 }), 0) // sem envio
  await c.atendimento.processarFila(0)
  return { ...c, retencao, regraId: r.id }
}

describe('retenção (ADR 0003)', () => {
  it('antes de 90 dias, nada é apagado', async () => {
    const { atendimento, retencao } = await comHistorico()
    retencao.purgar(90 * DIA)
    expect(atendimento.pedidos()).toHaveLength(2)
    expect(atendimento.semEnvio()).toHaveLength(1)
  })

  it('depois de 90 dias, apaga Pedidos e comentários sem envio', async () => {
    const { atendimento, retencao } = await comHistorico()
    retencao.purgar(90 * DIA + 1)
    expect(atendimento.pedidos()).toEqual([])
    expect(atendimento.semEnvio()).toEqual([])
  })

  it('os totais por Regra e post continuam valendo depois da limpeza', async () => {
    const { retencao, regraId } = await comHistorico()
    const antes = retencao.totais()
    retencao.purgar(90 * DIA + 1)
    expect(retencao.totais()).toEqual(antes)
    expect(antes).toEqual([{ regraId, postId: 'post-1', pedidos: 2, enviados: 1, falhas: 1 }])
  })

  it('limpar duas vezes não conta em dobro', async () => {
    const { retencao, regraId } = await comHistorico()
    retencao.purgar(90 * DIA + 1)
    retencao.purgar(91 * DIA)
    expect(retencao.totais()).toEqual([{ regraId, postId: 'post-1', pedidos: 2, enviados: 1, falhas: 1 }])
  })

  it('Pedido ainda na fila não é apagado, mesmo antigo', async () => {
    const c = cenario()
    c.regra()
    const retencao = criarRetencao(c.banco)
    c.atendimento.receber(evento('fluxo', { criadoEm: 0 }), 0)
    retencao.purgar(91 * DIA)
    expect(c.atendimento.pedidos()).toHaveLength(1)
  })

  it('depois da limpeza, a mesma Pessoa pode receber de novo', async () => {
    const { atendimento, retencao } = await comHistorico()
    retencao.purgar(90 * DIA + 1)
    expect(atendimento.receber(evento('fluxo', { autorId: 'p2', criadoEm: 91 * DIA }), 91 * DIA)).toEqual({ resultado: 'pedido' })
  })
})
