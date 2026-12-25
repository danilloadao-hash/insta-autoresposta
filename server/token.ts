import { gravarEstado, lerEstado, type Banco } from './banco.ts'
import { motivoDe, type Alertas, type Meta } from './meta.ts'
import { DIA } from '../shared/tempo.ts'

/** Renova quando faltar menos que isto para vencer (validade total: 60 dias). */
const RENOVAR_COM = 30 * DIA
/** Validade de um Token de longa duração novo, segundo a Meta. */
const VALIDADE_PADRAO = 60 * DIA

/** confirmada = a validade veio da Meta (falso logo ao conectar, quando ela ainda não deixou renovar). */
interface Guardado { token: string; expiraEm: number; renovadoEm: number; erro: string | null; confirmada: boolean; alertadoEm?: number }

export type EstadoToken =
  | { situacao: 'sem_token' }
  | { situacao: 'ok' | 'erro' | 'vencido'; diasRestantes: number; expiraEm: number; renovadoEm: number; erro: string | null; confirmada: boolean }

interface Deps { banco: Banco; meta: Meta; alertas: Alertas }

const diasAte = (expiraEm: number, agora: number) => Math.max(0, Math.floor((expiraEm - agora) / DIA))

/** O Token da Meta: guardado no banco, renovado antes de vencer, nunca exposto pelo estado. */
export function criarToken({ banco, meta, alertas }: Deps) {
  const ler = () => lerEstado<Guardado>(banco, 'token')
  const gravar = (g: Guardado) => gravarEstado(banco, 'token', g)

  function salvar(token: string, validoPorSegundos: number, agora: number, confirmada = true) {
    gravar({ token, expiraEm: agora + validoPorSegundos * 1000, renovadoEm: agora, erro: null, confirmada })
  }

  /**
   * Token colado no painel: a validade real é desconhecida. Renova já para descobri-la;
   * se a Meta recusar (Token com menos de 24 h), fica "a confirmar" e garantir() tenta de novo.
   */
  async function conectar(token: string, agora: number) {
    salvar(token, VALIDADE_PADRAO / 1000, agora, false)
    const r = await renovar(agora)
    if (!r.ok) gravar({ ...ler()!, erro: null })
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
    if (!g || (g.confirmada && g.expiraEm - agora >= RENOVAR_COM)) return
    const r = await renovar(agora)
    if (r.ok) return
    if (!g.confirmada && agora - g.renovadoEm < 2 * DIA) return gravar({ ...ler()!, erro: null }) // ainda novo demais
    if (g.alertadoEm !== undefined && agora - g.alertadoEm < DIA) return // no máximo um aviso por dia
    gravar({ ...ler()!, alertadoEm: agora })
    const dias = diasAte(g.expiraEm, agora)
    await alertas
      .enviar(`Não consegui renovar o token do Instagram (${r.erro}). Ele vence em ${dias} ${dias === 1 ? 'dia' : 'dias'}.`)
      .catch(() => {})
  }

  function estado(agora: number): EstadoToken {
    const g = ler()
    if (!g) return { situacao: 'sem_token' }
    const situacao = agora >= g.expiraEm ? 'vencido' : g.erro ? 'erro' : 'ok'
    return { situacao, diasRestantes: diasAte(g.expiraEm, agora), expiraEm: g.expiraEm, renovadoEm: g.renovadoEm, erro: g.erro, confirmada: g.confirmada !== false }
  }

  const atual = () => ler()?.token ?? null

  return { salvar, conectar, renovar, garantir, estado, atual }
}
