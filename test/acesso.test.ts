import { describe, expect, it } from 'vitest'
import { abrirBanco } from '../server/banco.ts'
import { criarAcesso, gerarHash } from '../server/acesso.ts'

const MIN = 60_000
const cenario = () => criarAcesso(abrirBanco(':memory:'), gerarHash('senha-certa'))

describe('acesso do Administrador', () => {
  it('senha certa abre sessão válida; sair encerra', () => {
    const a = cenario()
    const r = a.entrar('senha-certa', 0)
    if (!r.ok) throw new Error('esperava ok')
    expect(a.sessaoValida(r.sessao, 1000)).toBe(true)
    a.sair(r.sessao)
    expect(a.sessaoValida(r.sessao, 1000)).toBe(false)
  })
  it('senha errada não abre sessão', () => {
    expect(cenario().entrar('errada', 0)).toEqual({ ok: false, erro: 'Senha incorreta' })
  })
  it('5 erros seguidos bloqueiam por 15 minutos, mesmo com a senha certa', () => {
    const a = cenario()
    for (let i = 0; i < 5; i++) a.entrar('errada', 0)
    expect(a.entrar('senha-certa', MIN)).toEqual({ ok: false, erro: 'Muitas tentativas. Tente de novo em 14 min' })
    expect(a.entrar('senha-certa', 15 * MIN).ok).toBe(true)
  })
  it('acerto zera a contagem de erros', () => {
    const a = cenario()
    for (let i = 0; i < 4; i++) a.entrar('errada', 0)
    a.entrar('senha-certa', 0)
    for (let i = 0; i < 4; i++) a.entrar('errada', 0)
    expect(a.entrar('senha-certa', 0).ok).toBe(true)
  })
  it('sessão expira em 30 dias; sessão inventada não vale', () => {
    const a = cenario()
    const r = a.entrar('senha-certa', 0)
    if (!r.ok) throw new Error()
    expect(a.sessaoValida(r.sessao, 30 * 24 * 60 * MIN + 1)).toBe(false)
    expect(a.sessaoValida('inventada', 0)).toBe(false)
    expect(a.sessaoValida(undefined, 0)).toBe(false)
  })
  it('sem SENHA_HASH configurada, ninguém entra', () => {
    const a = criarAcesso(abrirBanco(':memory:'), '')
    expect(a.entrar('', 0)).toEqual({ ok: false, erro: 'Painel sem senha configurada no servidor' })
  })
})

describe('acesso: bloqueio por cliente', () => {
  it('erros de outro cliente não bloqueiam o Administrador', () => {
    const a = cenario()
    for (let i = 0; i < 5; i++) a.entrar('errada', 0, 'atacante')
    expect(a.entrar('senha-certa', 0, 'atacante').ok).toBe(false)
    expect(a.entrar('senha-certa', 0, 'admin').ok).toBe(true)
  })
  it('hash configurado com formato errado dá erro claro, sem quebrar', () => {
    const a = criarAcesso(abrirBanco(':memory:'), 'abc:123')
    expect(a.entrar('x', 0)).toEqual({ ok: false, erro: 'Senha incorreta' })
  })
})
