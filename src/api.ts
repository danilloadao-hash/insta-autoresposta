/** Chamadas à API do servidor. Erros viram ErroApi com mensagem pronta para a tela. */
export class ErroApi extends Error {
  readonly status: number
  readonly erros?: Record<string, string>
  constructor(status: number, mensagem: string, erros?: Record<string, string>) {
    super(mensagem)
    this.status = status
    this.erros = erros
  }
}

let aoPerderSessao = () => {}
export const quandoPerderSessao = (f: () => void) => (aoPerderSessao = f)

/** Mensagem pronta para a tela a partir de qualquer erro. */
export const mensagemDe = (e: unknown, padrao = 'Não consegui carregar') => (e instanceof ErroApi ? e.message : padrao)

export async function api<T>(caminho: string, opcoes: { metodo?: string; corpo?: unknown } = {}): Promise<T> {
  let r: Response
  try {
    r = await fetch(`/api${caminho}`, {
      method: opcoes.metodo ?? 'GET',
      headers: { 'X-Painel': '1', ...(opcoes.corpo !== undefined ? { 'Content-Type': 'application/json' } : {}) },
      body: opcoes.corpo !== undefined ? JSON.stringify(opcoes.corpo) : undefined,
      credentials: 'same-origin',
    })
  } catch {
    throw new ErroApi(0, 'Sem conexão com o servidor. Confira a internet e tente de novo.')
  }
  const dados = await r.json().catch(() => ({}))
  if (r.status === 401 && caminho !== '/entrar') aoPerderSessao()
  if (!r.ok) throw new ErroApi(r.status, dados.erro ?? 'Algo deu errado; tente de novo.', dados.erros)
  return dados as T
}

// ── tipos que o servidor devolve ──
export type Status = 'na_fila' | 'enviado' | 'falhou' | 'sem_envio'
export interface Item {
  tipo: 'pedido' | 'sem_envio'; id: number; pessoaUsuario: string; comentarioTexto: string; palavra: string
  postId: string; status: Status; motivo: string | null; tentativas: number; criadoEm: number
}
export interface Detalhe extends Item {
  mensagem: string | null; respostaPublica: string | null; enviadoEm: number | null; proximaTentativaEm: number | null
  podeReenviar: boolean
  orientacao: { texto: string; irPara: 'conta' | null } | null
}
export type EstadoToken =
  | { situacao: 'sem_token' }
  | { situacao: 'ok' | 'erro' | 'vencido'; diasRestantes: number; expiraEm: number; renovadoEm: number; erro: string | null; confirmada: boolean }
export interface Numeros { pedidos: number; enviados: number; falhas: number }
export interface Inicio {
  falhasPendentes: number; naFila: number; hoje: Numeros; seteDias: Numeros; ultimos: Item[]
  token: EstadoToken; conta: { id: string; usuario: string } | null; temRegra: boolean; temRegraLigada: boolean; ultimoEvento: number | null
}
export type Escopo = { tipo: 'todos' } | { tipo: 'post'; postId: string }
export interface Regra {
  id: number; palavra: string; escopo: Escopo; mensagem: string; frasesPublicas: string[]
  ligada: boolean; ligadaEm: number; enviadosTotal: number
}
export interface Post { id: string; legenda: string; miniatura: string | null; link: string; data: string }
export interface Conta { conta: { id: string; usuario: string } | null; token: EstadoToken; telegram: boolean; ultimoEvento: number | null }

// ── formatação ──
import { DIA, HORA, MIN } from '../shared/tempo.ts'
export function quando(ms: number, agora = Date.now()) {
  const d = agora - ms
  if (d < MIN) return 'agora'
  if (d < HORA) return `há ${Math.floor(d / MIN)} min`
  if (d < DIA) return `há ${Math.floor(d / HORA)} h`
  return new Date(ms).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' })
}
export const dataHora = (ms: number) =>
  new Date(ms).toLocaleString('pt-BR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
export const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`
