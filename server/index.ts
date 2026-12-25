/**
 * Servidor: webhook da Meta + API do painel + arquivos do painel (dist/) + agendador.
 * Configuração só por variável de ambiente (ADR 0007); veja deploy/app.env.exemplo.
 */
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import { existsSync, mkdirSync, readFileSync, statSync } from 'node:fs'
import { extname, join, normalize, resolve } from 'node:path'
import { abrirBanco } from './banco.ts'
import { criarAtendimento } from './atendimento.ts'
import { verificarAssinatura } from './assinatura.ts'
import { criarAcesso } from './acesso.ts'
import { criarMetaGraph, lerEventos } from './graph.ts'
import { criarPainel } from './painel.ts'
import { atualizarRegra, criarRegra, ligarRegra, listarRegras, obterRegra, validarRegra, type NovaRegra } from './regras.ts'
import { criarRetencao } from './retencao.ts'
import { criarTelegram } from './telegram.ts'
import { criarToken } from './token.ts'
import { casar } from '../shared/casamento.ts'
import { ErroMeta } from './meta.ts'

const env = process.env
const PORTA = Number(env.PORTA ?? 3340)
const DADOS = resolve(env.DADOS ?? './dados')
const APP_SECRET = env.APP_SECRET ?? ''
const VERIFY_TOKEN = env.VERIFY_TOKEN ?? ''
const PRODUCAO = env.NODE_ENV === 'production'
const DIST = resolve(import.meta.dirname, '..', 'dist')

mkdirSync(DADOS, { recursive: true })
const banco = abrirBanco(join(DADOS, 'insta.db'))

// ── estado simples (conta conectada, último evento do webhook) ──
const lerEstado = <T,>(chave: string): T | null => {
  const l = banco.prepare('SELECT valor FROM estado WHERE chave = ?').get(chave) as { valor: string } | undefined
  return l ? (JSON.parse(l.valor) as T) : null
}
const gravarEstado = (chave: string, valor: unknown) =>
  banco.prepare('INSERT INTO estado (chave, valor) VALUES (?, ?) ON CONFLICT (chave) DO UPDATE SET valor = excluded.valor')
    .run(chave, JSON.stringify(valor))
const apagarEstado = (chave: string) => banco.prepare('DELETE FROM estado WHERE chave = ?').run(chave)

type Conta = { id: string; usuario: string }
const conta = () => lerEstado<Conta>('conta')

// ── módulos ──
const alertas = criarTelegram(env.TELEGRAM_TOKEN ?? '', env.TELEGRAM_CHAT_ID ?? '')
let token: ReturnType<typeof criarToken>
const graph = criarMetaGraph(() => conta()?.id ?? null, () => token.atual())
token = criarToken({ banco, meta: graph.meta, alertas })
const atendimento = criarAtendimento({ banco, meta: graph.meta, alertas, contaId: () => conta()?.id ?? '' })
const retencao = criarRetencao(banco)
const painel = criarPainel(banco)
const acesso = criarAcesso(banco, env.SENHA_HASH ?? '')

// ── HTTP: utilitários ──
const LIMITE_CORPO = 1024 * 1024

function lerCorpo(req: IncomingMessage): Promise<Buffer> {
  return new Promise((ok, falha) => {
    const partes: Buffer[] = []
    let total = 0
    req.on('data', (p: Buffer) => {
      total += p.length
      if (total > LIMITE_CORPO) {
        falha(new Error('corpo grande demais'))
        req.destroy()
      } else partes.push(p)
    })
    req.on('end', () => ok(Buffer.concat(partes)))
    req.on('error', falha)
  })
}

function json(res: ServerResponse, status: number, dados: unknown, cabecalhos: Record<string, string> = {}) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...cabecalhos })
  res.end(JSON.stringify(dados))
}

function cookie(req: IncomingMessage, nome: string) {
  for (const par of (req.headers.cookie ?? '').split(';')) {
    const [k, ...v] = par.trim().split('=')
    if (k === nome) return decodeURIComponent(v.join('='))
  }
  return undefined
}

const COOKIE = 'sessao'
const atributosCookie = `Path=/; HttpOnly; SameSite=Strict${PRODUCAO ? '; Secure' : ''}`

const TIPOS: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2', '.png': 'image/png', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json',
}

function servirArquivo(res: ServerResponse, caminhoUrl: string) {
  let arquivo = normalize(join(DIST, decodeURIComponent(caminhoUrl)))
  if (!arquivo.startsWith(DIST) || !existsSync(arquivo) || statSync(arquivo).isDirectory()) arquivo = join(DIST, 'index.html')
  if (!existsSync(arquivo)) return json(res, 404, { erro: 'Painel não compilado (rode npm run build)' })
  const imutavel = arquivo.includes(`${join(DIST, 'assets')}`)
  res.writeHead(200, {
    'Content-Type': TIPOS[extname(arquivo)] ?? 'application/octet-stream',
    'Cache-Control': imutavel ? 'public, max-age=31536000, immutable' : 'no-cache',
  })
  res.end(readFileSync(arquivo))
}

// ── corpo das Regras vindo do painel ──
function lerNovaRegra(c: Record<string, unknown>): NovaRegra {
  const escopo = c.escopo as { tipo?: string; postId?: string } | undefined
  return {
    palavra: String(c.palavra ?? ''),
    mensagem: String(c.mensagem ?? ''),
    frasesPublicas: Array.isArray(c.frasesPublicas) ? c.frasesPublicas.map(String) : [],
    escopo: escopo?.tipo === 'post' ? { tipo: 'post', postId: String(escopo.postId ?? '') } : { tipo: 'todos' },
  }
}

function regrasComContagem() {
  const enviados = new Map<number, number>()
  for (const t of retencao.totais()) enviados.set(t.regraId, (enviados.get(t.regraId) ?? 0) + t.enviados)
  return listarRegras(banco).map((r) => ({ ...r, enviadosTotal: enviados.get(r.id) ?? 0 }))
}

// ── rotas ──
async function rotear(req: IncomingMessage, res: ServerResponse) {
  const url = new URL(req.url ?? '/', 'http://local')
  const rota = `${req.method} ${url.pathname}`
  const agora = Date.now()

  // Webhook da Meta: verificação (GET) e eventos (POST, assinados)
  if (rota === 'GET /webhook') {
    const ok = url.searchParams.get('hub.mode') === 'subscribe' && VERIFY_TOKEN && url.searchParams.get('hub.verify_token') === VERIFY_TOKEN
    res.writeHead(ok ? 200 : 403, { 'Content-Type': 'text/plain' })
    return res.end(ok ? (url.searchParams.get('hub.challenge') ?? '') : 'proibido')
  }
  if (rota === 'POST /webhook') {
    const corpo = await lerCorpo(req)
    if (!APP_SECRET || !verificarAssinatura(corpo, req.headers['x-hub-signature-256'] as string | undefined, APP_SECRET)) {
      res.writeHead(401)
      return res.end()
    }
    let payload: unknown = null
    try { payload = JSON.parse(corpo.toString('utf8')) } catch { /* ignorado */ }
    gravarEstado('ultimo_evento', agora)
    apagarEstado('alerta_webhook')
    for (const e of lerEventos(payload)) atendimento.receber(e, agora)
    res.writeHead(200)
    res.end()
    void atendimento.processarFila(agora) // envia já, sem esperar o próximo ciclo
    return
  }

  if (!url.pathname.startsWith('/api/')) return servirArquivo(res, url.pathname)

  // API do painel
  if (req.method !== 'GET' && req.headers['x-painel'] !== '1') return json(res, 403, { erro: 'Requisição recusada' })
  const corpoJson = async () => {
    try { return JSON.parse((await lerCorpo(req)).toString('utf8') || '{}') as Record<string, unknown> } catch { return {} }
  }

  if (rota === 'POST /api/entrar') {
    const r = acesso.entrar(String((await corpoJson()).senha ?? ''), agora)
    if (!r.ok) return json(res, 401, { erro: r.erro })
    return json(res, 200, { ok: true }, { 'Set-Cookie': `${COOKIE}=${r.sessao}; Max-Age=${r.maxAgeSeg}; ${atributosCookie}` })
  }
  const sessao = cookie(req, COOKIE)
  if (!acesso.sessaoValida(sessao, agora)) return json(res, 401, { erro: 'Entre de novo' })
  if (rota === 'POST /api/sair') {
    acesso.sair(sessao!)
    return json(res, 200, { ok: true }, { 'Set-Cookie': `${COOKIE}=; Max-Age=0; ${atributosCookie}` })
  }

  if (rota === 'GET /api/inicio') {
    return json(res, 200, {
      ...painel.inicio(agora),
      token: token.estado(agora),
      conta: conta(),
      temRegra: listarRegras(banco).length > 0,
      ultimoEvento: lerEstado<number>('ultimo_evento'),
    })
  }
  if (rota === 'GET /api/pedidos') {
    const filtro = url.searchParams.get('filtro') === 'falhas' ? 'falhas' : 'todos'
    const antes = Number(url.searchParams.get('antes')) || undefined
    return json(res, 200, painel.lista(filtro, 50, antes))
  }
  let m = /^GET \/api\/(pedido|sem_envio)\/(\d+)$/.exec(rota)
  if (m) {
    const d = painel.detalhe(m[1] as 'pedido' | 'sem_envio', Number(m[2]))
    return d ? json(res, 200, d) : json(res, 404, { erro: 'Não encontrado (pode ter sido apagado após 90 dias)' })
  }
  m = /^POST \/api\/pedido\/(\d+)\/reenviar$/.exec(rota)
  if (m) {
    const ok = atendimento.reenviar(Number(m[1]), agora)
    if (ok) await atendimento.processarFila(agora)
    return ok ? json(res, 200, painel.detalhe('pedido', Number(m[1]))) : json(res, 409, { erro: 'Só dá para reenviar um envio que falhou' })
  }
  if (rota === 'POST /api/reenviar-falhas') {
    const n = atendimento.reenviarFalhas(agora)
    await atendimento.processarFila(agora)
    return json(res, 200, { reenviados: n })
  }

  if (rota === 'GET /api/regras') return json(res, 200, regrasComContagem())
  if (rota === 'POST /api/regras' || /^PUT \/api\/regras\/\d+$/.test(rota)) {
    const id = req.method === 'PUT' ? Number(url.pathname.split('/').pop()) : undefined
    if (id !== undefined && !obterRegra(banco, id)) return json(res, 404, { erro: 'Regra não encontrada' })
    const nova = lerNovaRegra(await corpoJson())
    const erros = validarRegra(banco, nova, id)
    if (Object.keys(erros).length) return json(res, 422, { erros })
    if (id === undefined) return json(res, 201, criarRegra(banco, { ...nova, frasesPublicas: nova.frasesPublicas.map((f) => f.trim()).filter(Boolean) }, agora))
    atualizarRegra(banco, id, nova)
    return json(res, 200, obterRegra(banco, id))
  }
  m = /^POST \/api\/regras\/(\d+)\/ligar$/.exec(rota)
  if (m) {
    const id = Number(m[1])
    const r = obterRegra(banco, id)
    if (!r) return json(res, 404, { erro: 'Regra não encontrada' })
    const ligada = (await corpoJson()).ligada === true
    if (ligada) {
      const erros = validarRegra(banco, r, id)
      if (erros.palavra) return json(res, 409, { erro: erros.palavra })
    }
    ligarRegra(banco, id, ligada, agora)
    return json(res, 200, obterRegra(banco, id))
  }
  if (rota === 'POST /api/regras/testar') {
    const c = await corpoJson()
    const nova = lerNovaRegra(c)
    const comentario = { id: 't', texto: String(c.texto ?? ''), autorId: 'teste', postId: nova.escopo.tipo === 'post' ? nova.escopo.postId : 'qualquer', paiId: null, criadoEm: 1 }
    const dispara = !!casar(comentario, [{ ...nova, id: 1, ligada: true, ligadaEm: 0 }], conta()?.id ?? '')
    return json(res, 200, { dispara })
  }
  if (rota === 'GET /api/posts') {
    try {
      return json(res, 200, await graph.posts())
    } catch (e) {
      return json(res, 502, { erro: e instanceof ErroMeta ? e.message : 'Não consegui buscar os posts' })
    }
  }

  if (rota === 'GET /api/conta') {
    return json(res, 200, { conta: conta(), token: token.estado(agora), telegram: alertas.configurado, ultimoEvento: lerEstado<number>('ultimo_evento') })
  }
  if (rota === 'POST /api/conta/token') {
    const novo = String((await corpoJson()).token ?? '').trim()
    if (!novo) return json(res, 422, { erro: 'Cole o token gerado no painel da Meta' })
    try {
      const quem = await graph.quemSou(novo)
      gravarEstado('conta', quem)
      token.salvar(novo, 60 * 24 * 3600, agora)
      await token.garantir(agora)
      return json(res, 200, { conta: quem, token: token.estado(agora) })
    } catch (e) {
      return json(res, 422, { erro: e instanceof ErroMeta ? e.message : 'Não consegui validar o token' })
    }
  }
  if (rota === 'POST /api/conta/renovar') {
    const g = token.estado(agora)
    if (g.situacao === 'sem_token') return json(res, 409, { erro: 'Conecte a conta primeiro' })
    try {
      const novo = await graph.meta.renovarToken(token.atual()!)
      token.salvar(novo.token, novo.validoPorSegundos, agora)
      return json(res, 200, token.estado(agora))
    } catch (e) {
      return json(res, 502, { erro: e instanceof ErroMeta ? e.message : 'Não consegui renovar' })
    }
  }
  if (rota === 'POST /api/conta/testar-telegram') {
    if (!alertas.configurado) return json(res, 409, { erro: 'Telegram não configurado no servidor (TELEGRAM_TOKEN e TELEGRAM_CHAT_ID)' })
    try {
      await alertas.enviar('teste do painel. Se chegou, os alertas estão funcionando.')
      return json(res, 200, { ok: true })
    } catch {
      return json(res, 502, { erro: 'O Telegram recusou a mensagem; confira o token do bot e o chat' })
    }
  }

  return json(res, 404, { erro: 'Rota não encontrada' })
}

const servidor = createServer((req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('Referrer-Policy', 'no-referrer')
  res.setHeader('X-Frame-Options', 'DENY')
  rotear(req, res).catch((e) => {
    console.error(e)
    if (!res.headersSent) json(res, 500, { erro: 'Erro interno; tente de novo' })
  })
})

// ── agendador: os módulos só recebem "agora" ──
const HORA = 3600 * 1000
setInterval(() => void atendimento.processarFila(Date.now()), 15_000)
async function tarefasDiarias() {
  const agora = Date.now()
  await token.garantir(agora)
  retencao.purgar(agora)
  const ultimo = lerEstado<number>('ultimo_evento')
  const temRegraLigada = listarRegras(banco).some((r) => r.ligada)
  if (temRegraLigada && ultimo && agora - ultimo > 24 * HORA && !lerEstado('alerta_webhook')) {
    gravarEstado('alerta_webhook', agora)
    await alertas.enviar('o webhook não recebe comentários há mais de 24 h. Confira a assinatura do app na Meta.').catch(() => {})
  }
}
setInterval(() => void tarefasDiarias().catch(console.error), HORA)
void tarefasDiarias().catch(console.error)

servidor.listen(PORTA, '127.0.0.1', () => console.log(`insta-autoresposta em http://127.0.0.1:${PORTA}`))
