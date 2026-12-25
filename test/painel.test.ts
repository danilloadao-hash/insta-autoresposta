import { describe, expect, it } from 'vitest'
import { criarPainel } from '../server/painel.ts'
import { cenario, evento } from './apoio.ts'

describe('painel: lista paginada', () => {
  it('itens com o mesmo instante não somem entre páginas', () => {
    const { atendimento, banco, regra } = cenario()
    regra()
    for (let i = 0; i < 5; i++) atendimento.receber(evento('fluxo', { autorId: 'p' + i }), 1000) // mesmo lote do webhook
    atendimento.receber(evento('fluxo', { autorId: 'p0' }), 1000) // sem envio, mesmo instante
    const painel = criarPainel(banco)
    const vistos: string[] = []
    let cursor
    for (;;) {
      const pagina = painel.lista('todos', 2, cursor)
      if (!pagina.length) break
      vistos.push(...pagina.map((i) => `${i.tipo}-${i.id}`))
      const u = pagina[pagina.length - 1]
      cursor = { criadoEm: u.criadoEm, tipo: u.tipo, id: u.id }
    }
    expect(vistos).toHaveLength(6)
    expect(new Set(vistos).size).toBe(6)
  })

  it('falhas fora da janela de 7 dias não contam como pendentes no Início', async () => {
    const { atendimento, banco, regra } = cenario()
    regra()
    atendimento.receber(evento('fluxo', { criadoEm: 0 }), 0)
    const oitoDias = 8 * 24 * 3600_000
    await atendimento.processarFila(oitoDias)
    expect(criarPainel(banco).inicio(oitoDias).falhasPendentes).toBe(0)
  })
})
