import { gravarEstado, lerEstado, type Banco } from './banco.ts'
import { motivoDe, type Alertas, type Meta } from './meta.ts'
import { DIA } from '../shared/tempo.ts'

/** Renova quando faltar menos que isto para vencer (validade total: 60 dias). */
const RENOVAR_COM = 30 * DIA

interface Guardado { token: string; expiraEm: number; renovadoEm: number; erro: string | null }

export type EstadoToken =
  | { situacao: 'sem_token' }
  | { situacao: 'ok' | 'erro' | 'vencido'; diasRestantes: number; expiraEm: number; renovadoEm: number; erro: string | null }

interface Deps { banco: Banco; meta: Meta; alertas: Alertas }

const diasAte = (expiraEm: number, agora: number) => Math.max(0, Math.floor((expiraEm - agora) / DIA))

/** O Token da Meta: guardado no banco, renovado antes de vencer, nunca exposto pelo estado. */
export function criarToken({ banco, meta, alertas }: Deps) {
  const ler = () => lerEstado<Guardado>(banco, 'token')
  const gravar = (g: Guardado) => gravarEstado(banco, 'token', g)

  function salvar(token: string, validoPorSegundos: number, agora: number) {
    gravar({ token, expiraEm: agora + validoPorSegundos * 1000, renovadoEm: agora, erro: null })
  }

  /** Renova já. Em falha, mantém o Token atual e registra o motivo no estado. */
  async function renovar(agora: number): Promise<{ ok: true } | { ok: false; erro: string }> {
    const g = ler()
    if (!g) return { ok: false, erro: 'Conecte a conta primeiro' }
    try {
      const novo = await meta.renovarToken(g.token)
      salvar(novo.token, novo.validoPorSegundos, agora)
      return { ok: true }
    } catch (e) {
      const erro = motivoDe(e)
      gravar({ ...g, erro })
      return { ok: false, erro }
    }
  }

  /** Chamada diária: renova se faltar menos de 30 dias e avisa se não conseguir. */
  async function garantir(agora: number) {
    const g = ler()
    if (!g || g.expiraEm - agora >= RENOVAR_COM) return
    const r = await renovar(agora)
    if (r.ok) return
    const dias = diasAte(g.expiraEm, agora)
    await alertas
      .enviar(`Não consegui renovar o token do Instagram (${r.erro}). Ele vence em ${dias} ${dias === 1 ? 'dia' : 'dias'}.`)
      .catch(() => {})
  }

  function estado(agora: number): EstadoToken {
    const g = ler()
    if (!g) return { situacao: 'sem_token' }
    const situacao = agora >= g.expiraEm ? 'vencido' : g.erro ? 'erro' : 'ok'
    return { situacao, diasRestantes: diasAte(g.expiraEm, agora), expiraEm: g.expiraEm, renovadoEm: g.renovadoEm, erro: g.erro }
  }

  const atual = () => ler()?.token ?? null

  return { salvar, renovar, garantir, estado, atual }
}
