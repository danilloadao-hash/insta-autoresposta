import { describe, expect, it } from 'vitest'
import { abrirBanco } from '../server/banco.ts'
import { atualizarRegra, criarRegra, ligarRegra, obterRegra, validarRegra, type NovaRegra } from '../server/regras.ts'

const base: NovaRegra = { palavra: 'FLUXO', escopo: { tipo: 'todos' }, mensagem: 'link', frasesPublicas: ['Te mandei!'] }

describe('validarRegra', () => {
  it('Regra completa é válida', () => {
    expect(validarRegra(abrirBanco(':memory:'), base)).toEqual({})
  })
  it.each([['', 'Escreva a palavra-chave'], ['dois termos', 'Use uma palavra só, sem espaços'], ['flu-xo', 'Use só letras e números']])(
    'Palavra-chave "%s" → %s',
    (palavra, erro) => {
      expect(validarRegra(abrirBanco(':memory:'), { ...base, palavra }).palavra).toBe(erro)
    },
  )
  it('Mensagem vazia ou acima de 1.000 caracteres', () => {
    const b = abrirBanco(':memory:')
    expect(validarRegra(b, { ...base, mensagem: '  ' }).mensagem).toBe('Escreva a mensagem do direct')
    expect(validarRegra(b, { ...base, mensagem: 'x'.repeat(1001) }).mensagem).toBe('A mensagem passou de 1.000 caracteres')
    expect(validarRegra(b, { ...base, mensagem: 'x'.repeat(1000) }).mensagem).toBeUndefined()
  })
  it('exige ao menos uma frase pública não vazia', () => {
    expect(validarRegra(abrirBanco(':memory:'), { ...base, frasesPublicas: ['', ' '] }).frasesPublicas).toBe(
      'Escreva ao menos uma resposta pública',
    )
  })
  it('Escopo de post exige o post escolhido', () => {
    expect(validarRegra(abrirBanco(':memory:'), { ...base, escopo: { tipo: 'post', postId: '' } }).escopo).toBe('Escolha o post')
  })
  it('conflito: mesma palavra (sem acento/caixa) em outra Regra ligada no mesmo escopo', () => {
    const b = abrirBanco(':memory:')
    const r = criarRegra(b, { ...base, palavra: 'Fluxo' }, 0)
    expect(validarRegra(b, { ...base, palavra: 'flúxo' }).palavra).toBe(`Já existe uma Regra ligada com esta palavra (#${r.id})`)
    expect(validarRegra(b, { ...base, palavra: 'fluxo' }, r.id)).toEqual({}) // editar a própria
    expect(validarRegra(b, { ...base, escopo: { tipo: 'post', postId: 'p9' } }).palavra).toBeUndefined()
    ligarRegra(b, r.id, false, 10)
    expect(validarRegra(b, base).palavra).toBeUndefined()
  })
})

describe('ligar e editar', () => {
  it('religar atualiza o instante de ligação (comentários do período desligado não contam)', () => {
    const b = abrirBanco(':memory:')
    const r = criarRegra(b, base, 0)
    ligarRegra(b, r.id, false, 100)
    ligarRegra(b, r.id, true, 5500)
    expect(obterRegra(b, r.id)).toMatchObject({ ligada: true, ligadaEm: 5000 })
  })
  it('editar troca os textos e preserva ligação', () => {
    const b = abrirBanco(':memory:')
    const r = criarRegra(b, base, 0)
    atualizarRegra(b, r.id, { ...base, mensagem: 'novo link' })
    expect(obterRegra(b, r.id)).toMatchObject({ mensagem: 'novo link', ligada: true, ligadaEm: 0 })
  })
})

describe('Regras: regras do módulo', () => {
  it('o instante de ligação é gravado em segundos, como a hora da Meta', () => {
    const b = abrirBanco(':memory:')
    const r = criarRegra(b, base, 5730)
    expect(r.ligadaEm).toBe(5000)
    ligarRegra(b, r.id, false, 9000)
    ligarRegra(b, r.id, true, 12_999)
    expect(obterRegra(b, r.id)?.ligadaEm).toBe(12_000)
  })
  it('não liga se outra Regra ligada usa a mesma palavra no mesmo Escopo', () => {
    const b = abrirBanco(':memory:')
    const a = criarRegra(b, base, 0)
    ligarRegra(b, a.id, false, 0)
    const c = criarRegra(b, base, 0)
    expect(ligarRegra(b, a.id, true, 10)).toBe(`Já existe uma Regra ligada com esta palavra (#${c.id})`)
    expect(obterRegra(b, a.id)?.ligada).toBe(false)
  })
  it('frases públicas vazias são descartadas ao criar', () => {
    const b = abrirBanco(':memory:')
    expect(criarRegra(b, { ...base, frasesPublicas: [' Oi ', '', '  '] }, 0).frasesPublicas).toEqual(['Oi'])
  })
})
