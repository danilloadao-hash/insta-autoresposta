/** Login do único Administrador: senha (hash scrypt em variável de ambiente) + sessão em cookie. */
import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'
import type { Banco } from './banco.ts'
import { DIA, MIN } from '../shared/tempo.ts'

const DURACAO_SESSAO = 30 * DIA
const MAX_ERROS = 5
const BLOQUEIO = 15 * MIN

/** "sal:hash" em hex. Gere com: node -e "import('./server/acesso.ts').then(m=>console.log(m.gerarHash('SUA-SENHA')))" */
export function gerarHash(senha: string) {
  const sal = randomBytes(16)
  return `${sal.toString('hex')}:${scryptSync(senha, sal, 64).toString('hex')}`
}

function confere(senha: string, hash: string) {
  const [sal, h] = hash.split(':')
  const esperado = Buffer.from(h ?? '', 'hex')
  if (!sal || esperado.length !== 64) return false // hash mal configurado: ninguém entra, sem erro 500
  return timingSafeEqual(scryptSync(senha, Buffer.from(sal, 'hex'), 64), esperado)
}

/** no banco fica só o hash da sessão: um vazamento do arquivo não abre o painel */
const resumo = (sessao: string) => createHash('sha256').update(sessao).digest('hex')

export type ResultadoEntrada = { ok: true; sessao: string; maxAgeSeg: number } | { ok: false; erro: string }

export function criarAcesso(banco: Banco, senhaHash: string) {
  banco.exec('CREATE TABLE IF NOT EXISTS sessoes (resumo TEXT PRIMARY KEY, expira INTEGER NOT NULL)')
  /** tentativas por cliente (IP): um estranho errando a senha não bloqueia o Administrador */
  const tentativas = new Map<string, { erros: number; bloqueadoAte: number }>()

  function entrar(senha: string, agora: number, cliente = ''): ResultadoEntrada {
    if (!senhaHash) return { ok: false, erro: 'Painel sem senha configurada no servidor' }
    const t = tentativas.get(cliente) ?? { erros: 0, bloqueadoAte: 0 }
    if (agora < t.bloqueadoAte)
      return { ok: false, erro: `Muitas tentativas. Tente de novo em ${Math.ceil((t.bloqueadoAte - agora) / MIN)} min` }
    if (!confere(senha, senhaHash)) {
      if (++t.erros >= MAX_ERROS) Object.assign(t, { erros: 0, bloqueadoAte: agora + BLOQUEIO })
      if (tentativas.size > 10_000) tentativas.clear() // limite de memória
      tentativas.set(cliente, t)
      return { ok: false, erro: 'Senha incorreta' }
    }
    tentativas.delete(cliente)
    const sessao = randomBytes(32).toString('hex')
    banco.prepare('DELETE FROM sessoes WHERE expira < ?').run(agora)
    banco.prepare('INSERT INTO sessoes (resumo, expira) VALUES (?, ?)').run(resumo(sessao), agora + DURACAO_SESSAO)
    return { ok: true, sessao, maxAgeSeg: DURACAO_SESSAO / 1000 }
  }

  const sessaoValida = (sessao: string | undefined, agora: number) =>
    !!sessao && !!banco.prepare('SELECT 1 FROM sessoes WHERE resumo = ? AND expira > ?').get(resumo(sessao), agora)

  const sair = (sessao: string) => banco.prepare('DELETE FROM sessoes WHERE resumo = ?').run(resumo(sessao))

  return { entrar, sessaoValida, sair }
}
