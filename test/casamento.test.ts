import { describe, expect, it } from 'vitest'
import { casar, type Comentario, type RegraCasavel } from '../shared/casamento.ts'

const CONTA = 'conta-1'
const regra = (o: Partial<RegraCasavel> = {}): RegraCasavel => ({
  id: 1, palavra: 'FLUXO', escopo: { tipo: 'todos' }, ligada: true, ligadaEm: 0, ...o,
})
const comentario = (texto: string, o: Partial<Comentario> = {}): Comentario => ({
  id: 'c1', texto, autorId: 'p1', postId: 'post-1', paiId: null, criadoEm: 1000, ...o,
})

describe('casar', () => {
  it('comentário igual à Palavra-chave dispara a Regra', () => {
    expect(casar(comentario('FLUXO'), [regra()], CONTA)?.id).toBe(1)
  })
})

describe('casar: reconhecimento da Palavra-chave', () => {
  it.each([
    'fluxo', 'Fluxo!', 'quero o FLUXO pfv', 'FLUXO 🔥', '#fluxo', 'flúxo', '  fluxo  ', 'manda o fluxo.',
  ])('dispara com "%s"', (texto) => {
    expect(casar(comentario(texto), [regra()], CONTA)).not.toBeNull()
  })

  it.each(['influxo', 'fluxograma', 'flu xo', '', 'quero'])('não dispara com "%s"', (texto) => {
    expect(casar(comentario(texto), [regra()], CONTA)).toBeNull()
  })

  it('acento na Palavra-chave cadastrada também é ignorado', () => {
    expect(casar(comentario('quero a lição'), [regra({ palavra: 'LICAO' })], CONTA)).not.toBeNull()
    expect(casar(comentario('quero a licao'), [regra({ palavra: 'Lição' })], CONTA)).not.toBeNull()
  })
})

describe('casar: quando não responde', () => {
  it('ignora comentário da própria conta', () => {
    expect(casar(comentario('fluxo', { autorId: CONTA }), [regra()], CONTA)).toBeNull()
  })
  it('ignora resposta a outro comentário', () => {
    expect(casar(comentario('fluxo', { paiId: 'c0' }), [regra()], CONTA)).toBeNull()
  })
  it('ignora Regra desligada', () => {
    expect(casar(comentario('fluxo'), [regra({ ligada: false })], CONTA)).toBeNull()
  })
  it('ignora comentário feito antes de a Regra ser ligada', () => {
    expect(casar(comentario('fluxo', { criadoEm: 999 }), [regra({ ligadaEm: 1000 })], CONTA)).toBeNull()
    expect(casar(comentario('fluxo', { criadoEm: 1000 }), [regra({ ligadaEm: 1000 })], CONTA)).not.toBeNull()
  })
})

describe('casar: Escopo', () => {
  const doPost = regra({ id: 2, escopo: { tipo: 'post', postId: 'post-9' } })
  it('Regra de um post só vale naquele post', () => {
    expect(casar(comentario('fluxo', { postId: 'post-9' }), [doPost], CONTA)?.id).toBe(2)
    expect(casar(comentario('fluxo', { postId: 'post-1' }), [doPost], CONTA)).toBeNull()
  })
  it('Regra do post tem prioridade sobre a de todos os posts, com a mesma palavra', () => {
    expect(casar(comentario('fluxo', { postId: 'post-9' }), [regra(), doPost], CONTA)?.id).toBe(2)
  })
  it('com palavras diferentes no mesmo comentário, vence a Regra de menor id (a mais antiga)', () => {
    const outra = regra({ id: 7, palavra: 'guia' })
    expect(casar(comentario('guia e fluxo'), [outra, regra({ id: 3 })], CONTA)?.id).toBe(3)
  })
})

describe('casar: precisão da hora', () => {
  it('a Meta informa a hora em segundos: comentário no mesmo segundo da ligação conta', () => {
    expect(casar(comentario('fluxo', { criadoEm: 5000 }), [regra({ ligadaEm: 5730 })], CONTA)).not.toBeNull()
    expect(casar(comentario('fluxo', { criadoEm: 4000 }), [regra({ ligadaEm: 5730 })], CONTA)).toBeNull()
  })
})
