import type { EventoComentario } from './atendimento.ts'
import { ErroMeta, MOTIVO_GENERICO, type Meta } from './meta.ts'

/** META_RAIZ só para teste de ponta a ponta com uma Meta falsa local; em produção fica o padrão. */
const RAIZ = process.env.META_RAIZ || 'https://graph.instagram.com'
const BASE = `${RAIZ}/v23.0`

type Obj = Record<string, unknown>
const obj = (v: unknown): Obj | null => (v && typeof v === 'object' ? (v as Obj) : null)
const str = (v: unknown) => (typeof v === 'string' && v ? v : null)

/** Eventos de comentário de um POST do webhook. Tudo o que não for comentário completo é ignorado. */
export function lerEventos(payload: unknown): EventoComentario[] {
  const p = obj(payload)
  if (p?.object !== 'instagram' || !Array.isArray(p.entry)) return []
  const eventos: EventoComentario[] = []
  for (const entrada of p.entry.map(obj)) {
    const criadoEm = typeof entrada?.time === 'number' ? entrada.time * 1000 : null
    for (const mudanca of Array.isArray(entrada?.changes) ? entrada.changes.map(obj) : []) {
      if (mudanca?.field !== 'comments') continue
      const v = obj(mudanca.value)
      const de = obj(v?.from)
      const id = str(v?.id), texto = str(v?.text), autorId = str(de?.id), postId = str(obj(v?.media)?.id)
      if (!id || texto === null || !autorId || !postId || criadoEm === null) continue
      eventos.push({ id, texto, autorId, autorUsuario: str(de?.username) ?? autorId, postId, paiId: str(v?.parent_id), criadoEm })
    }
  }
  return eventos
}

/** Erro da Graph API → ErroMeta com motivo em português. */
export function traduzirErroGraph(status: number, corpo: unknown): ErroMeta {
  const e = obj(obj(corpo)?.error)
  const code = typeof e?.code === 'number' ? e.code : null
  if (code !== null && [4, 17, 32, 613].includes(code)) return new ErroMeta('A Meta limitou o número de envios; tentaremos de novo', false, 'limite')
  // texto confirmado só em teste real; a Meta não documenta um código próprio para isso
  if (/already (been )?(replied|responded)/i.test(str(e?.message) ?? ''))
    return new ErroMeta('Este comentário já recebeu resposta no direct', true, 'ja_respondido')
  if (code === 190) return new ErroMeta('Token do Instagram inválido ou vencido', true, 'token')
  if (code === 551) return new ErroMeta('Esta pessoa não pode receber mensagens agora', true, 'pessoa')
  if (status >= 500 || status === 0) return new ErroMeta('Instagram fora do ar; tentaremos de novo', false)
  return new ErroMeta(`O Instagram recusou o envio (${str(e?.message) ?? 'erro ' + status})`, true)
}

export interface Post { id: string; legenda: string; miniatura: string | null; link: string; data: string }

/** Adapter real da seam Meta. `token()` lê sempre o Token atual (ele é renovado em uso). */
export function criarMetaGraph(contaId: () => string | null, token: () => string | null) {
  async function chamar(caminho: string, opcoes: { metodo?: 'GET' | 'POST'; corpo?: object; tokenUsado?: string } = {}) {
    const t = opcoes.tokenUsado ?? token()
    if (!t) throw new ErroMeta('Conta do Instagram não conectada', true, 'token')
    let r: Response
    try {
      r = await fetch(caminho.startsWith('http') ? caminho : `${BASE}${caminho}`, {
        method: opcoes.metodo ?? 'GET',
        headers: { Authorization: `Bearer ${t}`, ...(opcoes.corpo ? { 'Content-Type': 'application/json' } : {}) },
        body: opcoes.corpo ? JSON.stringify(opcoes.corpo) : undefined,
        signal: AbortSignal.timeout(15_000),
      })
    } catch {
      throw new ErroMeta(MOTIVO_GENERICO, false)
    }
    const corpo = await r.json().catch(() => ({}))
    if (!r.ok) throw traduzirErroGraph(r.status, corpo)
    return corpo as Obj
  }

  const meta: Meta = {
    async respostaPrivada(comentarioId, texto) {
      await chamar(`/${contaId() ?? 'me'}/messages`, { metodo: 'POST', corpo: { recipient: { comment_id: comentarioId }, message: { text: texto } } })
    },
    async respostaPublica(comentarioId, texto) {
      await chamar(`/${comentarioId}/replies`, { metodo: 'POST', corpo: { message: texto } })
    },
    async renovarToken(atual) {
      // endpoint sem versão, com o token na query (documentação da Meta)
      const url = `${RAIZ}/refresh_access_token?grant_type=ig_refresh_token&access_token=${encodeURIComponent(atual)}`
      const r = await chamar(url, { tokenUsado: atual })
      return { token: String(r.access_token), validoPorSegundos: Number(r.expires_in) }
    },
  }

  /** Quem é a conta deste Token (usado ao conectar). */
  async function quemSou(tokenNovo: string): Promise<{ id: string; usuario: string }> {
    const r = await chamar('/me?fields=user_id,username', { tokenUsado: tokenNovo })
    return { id: String(r.user_id), usuario: String(r.username) }
  }

  async function posts(): Promise<Post[]> {
    const r = await chamar('/me/media?fields=id,caption,media_type,thumbnail_url,media_url,permalink,timestamp&limit=24')
    return ((r.data as Obj[]) ?? []).map((m) => ({
      id: String(m.id),
      legenda: str(m.caption) ?? '',
      miniatura: str(m.thumbnail_url) ?? (m.media_type === 'VIDEO' ? null : str(m.media_url)),
      link: String(m.permalink ?? ''),
      data: String(m.timestamp ?? ''),
    }))
  }

  return { meta, quemSou, posts }
}
