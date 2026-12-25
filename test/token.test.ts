import { describe, expect, it } from 'vitest'
import { abrirBanco } from '../server/banco.ts'
import { ErroMeta } from '../server/meta.ts'
import { criarToken } from '../server/token.ts'
import { AlertasFalsos, DIA, MetaFalsa } from './apoio.ts'

function cenario() {
  const meta = new MetaFalsa()
  const alertas = new AlertasFalsos()
  const token = criarToken({ banco: abrirBanco(':memory:'), meta, alertas })
  return { meta, alertas, token }
}
const SESSENTA_DIAS = 60 * 24 * 3600

describe('token', () => {
  it('sem Token conectado, não faz nada e informa a situação', async () => {
    const { meta, token } = cenario()
    await token.garantir(0)
    expect(meta.renovacoes).toEqual([])
    expect(token.estado(0)).toMatchObject({ situacao: 'sem_token' })
  })

  it('com mais de 30 dias de validade, não renova', async () => {
    const { meta, token } = cenario()
    token.salvar('t1', SESSENTA_DIAS, 0)
    await token.garantir(29 * DIA)
    expect(meta.renovacoes).toEqual([])
    expect(token.estado(29 * DIA)).toMatchObject({ situacao: 'ok', diasRestantes: 31 })
  })

  it('com menos de 30 dias, renova e passa a usar o Token novo', async () => {
    const { meta, token } = cenario()
    token.salvar('t1', SESSENTA_DIAS, 0)
    await token.garantir(31 * DIA)
    expect(meta.renovacoes).toEqual(['t1'])
    expect(token.atual()).toBe('t1-novo')
    expect(token.estado(31 * DIA)).toMatchObject({ situacao: 'ok', diasRestantes: 60, renovadoEm: 31 * DIA })
  })

  it('se a renovação falhar, mantém o Token atual, registra o motivo e avisa', async () => {
    const { meta, alertas, token } = cenario()
    token.salvar('t1', SESSENTA_DIAS, 0)
    meta.falhaRenovacao = new ErroMeta('Token revogado na Meta', true)
    await token.garantir(55 * DIA)
    expect(token.atual()).toBe('t1')
    expect(token.estado(55 * DIA)).toMatchObject({ situacao: 'erro', diasRestantes: 5, erro: 'Token revogado na Meta' })
    expect(alertas.enviados).toEqual(['Não consegui renovar o token do Instagram (Token revogado na Meta). Ele vence em 5 dias.'])
  })

  it('Token vencido aparece como vencido', () => {
    const { token } = cenario()
    token.salvar('t1', SESSENTA_DIAS, 0)
    expect(token.estado(61 * DIA)).toMatchObject({ situacao: 'vencido' })
  })

  it('o estado mostrado no painel nunca contém o Token', () => {
    const { token } = cenario()
    token.salvar('segredo-123', SESSENTA_DIAS, 0)
    expect(JSON.stringify(token.estado(0))).not.toContain('segredo-123')
  })
})

describe('token: renovar agora (botão do painel)', () => {
  it('renova mesmo com validade longa', async () => {
    const { meta, token } = cenario()
    token.salvar('t1', SESSENTA_DIAS, 0)
    expect(await token.renovar(DIA)).toEqual({ ok: true })
    expect(meta.renovacoes).toEqual(['t1'])
  })
  it('falha fica registrada no estado, igual à renovação automática', async () => {
    const { meta, token } = cenario()
    token.salvar('t1', SESSENTA_DIAS, 0)
    meta.falhaRenovacao = new ErroMeta('Token revogado na Meta', true)
    expect(await token.renovar(DIA)).toEqual({ ok: false, erro: 'Token revogado na Meta' })
    expect(token.estado(DIA)).toMatchObject({ situacao: 'erro', erro: 'Token revogado na Meta' })
  })
  it('sem Token, não há o que renovar', async () => {
    expect(await cenario().token.renovar(0)).toEqual({ ok: false, erro: 'Conecte a conta primeiro' })
  })
})

describe('token: alerta e conexão', () => {
  it('renovação falhando avisa no máximo uma vez por dia', async () => {
    const { meta, alertas, token } = cenario()
    token.salvar('t1', SESSENTA_DIAS, 0)
    meta.falhaRenovacao = new ErroMeta('Token revogado na Meta', true)
    for (let h = 0; h < 30; h++) await token.garantir(31 * DIA + h * 3600_000)
    expect(alertas.enviados).toHaveLength(2) // hora 0 e hora 24
  })

  it('ao conectar, renova na hora para saber a validade real', async () => {
    const { meta, token } = cenario()
    await token.conectar('novo', 0)
    expect(meta.renovacoes).toEqual(['novo'])
    expect(token.estado(0)).toMatchObject({ situacao: 'ok', confirmada: true, diasRestantes: 60 })
  })

  it('se a Meta não deixar renovar ainda, a validade fica a confirmar e o app tenta sozinho depois', async () => {
    const { meta, alertas, token } = cenario()
    meta.falhaRenovacao = new ErroMeta('Token muito novo para renovar', true)
    await token.conectar('novo', 0)
    expect(token.estado(0)).toMatchObject({ situacao: 'ok', confirmada: false, erro: null })
    await token.garantir(3600_000) // ainda recusa: sem alerta
    expect(alertas.enviados).toEqual([])
    meta.falhaRenovacao = null
    await token.garantir(DIA + 3600_000)
    expect(token.estado(DIA + 3600_000)).toMatchObject({ confirmada: true })
  })
})
