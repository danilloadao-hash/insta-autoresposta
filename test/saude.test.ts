import { describe, expect, it } from 'vitest'
import { criarSaude } from '../server/saude.ts'
import { AlertasFalsos, cenario, DIA } from './apoio.ts'

function montar() {
  const c = cenario()
  const alertas = new AlertasFalsos()
  return { ...c, alertas, saude: criarSaude({ banco: c.banco, alertas }) }
}
const AVISO = 'o webhook não recebe comentários há mais de 24 h. Confira a assinatura do app na Meta.'

describe('saúde do webhook', () => {
  it('avisa uma vez quando passa de 24 h sem eventos, com Regra ligada', async () => {
    const { saude, alertas, regra } = montar()
    regra()
    saude.registrarEvento(0)
    await saude.verificar(DIA)
    expect(alertas.enviados).toEqual([])
    await saude.verificar(DIA + 1)
    await saude.verificar(2 * DIA)
    expect(alertas.enviados).toEqual([AVISO])
  })
  it('um novo evento rearma o aviso', async () => {
    const { saude, alertas, regra } = montar()
    regra()
    saude.registrarEvento(0)
    await saude.verificar(DIA + 1)
    saude.registrarEvento(DIA + 2)
    await saude.verificar(2 * DIA + 3)
    expect(alertas.enviados).toHaveLength(2)
    expect(saude.ultimoEvento()).toBe(DIA + 2)
  })
  it('não avisa sem Regra ligada nem antes do primeiro evento', async () => {
    const semRegra = montar()
    semRegra.saude.registrarEvento(0)
    await semRegra.saude.verificar(3 * DIA)
    const semEvento = montar()
    semEvento.regra()
    await semEvento.saude.verificar(3 * DIA)
    expect([...semRegra.alertas.enviados, ...semEvento.alertas.enviados]).toEqual([])
  })
})
