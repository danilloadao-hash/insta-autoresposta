import type { Banco } from './banco.ts'
import { ErroMeta, type Alertas, type Meta } from './meta.ts'

const DIA = 24 * 3600 * 1000
/** Renova quando faltar menos que isto para vencer (validade total: 60 dias). */
const RENOVAR_COM = 30 * DIA

interface Guardado { token: string; expiraEm: number; renovadoEm: number; erro: string | null }

export type EstadoToken =
  | { situacao: 'sem_token' }
  | { situacao: 'ok' | 'erro' | 'vencido'; diasRestantes: number; expiraEm: number; renovadoEm: number; erro: string | null }

interface Deps { banco: Banco; meta: Meta; alertas: Alertas }

/** O Token da Meta: guardado no banco, renovado antes de vencer, nunca exposto pelo estado. */
export function criarToken({ banco, meta, alertas }: Deps) {
  const ler = (): Guardado | null => {
    const l = banco.prepare(`SELECT valor FROM estado WHERE chave = 'token'`).get() as { valor: string } | undefined
    return l ? JSON.parse(l.valor) : null
  }
  const gravar = (g: Guardado) =>
    banco.prepare(`INSERT INTO estado (chave, valor) VALUES ('token', ?)
                   ON CONFLICT (chave) DO UPDATE SET valor = excluded.valor`).run(JSON.stringify(g))

  function salvar(token: string, validoPorSegundos: number, agora: number) {
    gravar({ token, expiraEm: agora + validoPorSegundos * 1000, renovadoEm: agora, erro: null })
  }

  async function garantir(agora: number) {
    const g = ler()
    if (!g || g.expiraEm - agora >= RENOVAR_COM) return
    try {
      const novo = await meta.renovarToken(g.token)
      salvar(novo.token, novo.validoPorSegundos, agora)
    } catch (e) {
      const erro = e instanceof ErroMeta ? e.message : 'Falha de comunicação com o Instagram'
      gravar({ ...g, erro })
      const dias = Math.max(0, Math.floor((g.expiraEm - agora) / DIA))
      await alertas
        .enviar(`Não consegui renovar o token do Instagram (${erro}). Ele vence em ${dias} ${dias === 1 ? 'dia' : 'dias'}.`)
        .catch(() => {})
    }
  }

  function estado(agora: number): EstadoToken {
    const g = ler()
    if (!g) return { situacao: 'sem_token' }
    const situacao = agora >= g.expiraEm ? 'vencido' : g.erro ? 'erro' : 'ok'
    return {
      situacao,
      diasRestantes: Math.max(0, Math.floor((g.expiraEm - agora) / DIA)),
      expiraEm: g.expiraEm,
      renovadoEm: g.renovadoEm,
      erro: g.erro,
    }
  }

  const atual = () => ler()?.token ?? null

  return { salvar, garantir, estado, atual }
}
