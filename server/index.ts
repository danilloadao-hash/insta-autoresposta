/**
 * Servidor: webhook da Meta + API do painel + arquivos do painel (dist/) + agendador.
 * Configuração só por variável de ambiente (ADR 0007); veja deploy/app.env.exemplo.
 */
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import { existsSync, mkdirSync, readFileSync, statSync } from 'node:fs'
import { extname, isAbsolute, join, relative, resolve } from 'node:path'
import { abrirBanco, gravarEstado, lerEstado } from './banco.ts'
import { criarAtendimento } from './atendimento.ts'
import { verificarAssinatura } from './assinatura.ts'
import { criarAcesso } from './acesso.ts'
import { criarMetaGraph, lerEventos } from './graph.ts'
import { criarPainel } from './painel.ts'
import { algumaLigada, algumaRegra, atualizarRegra, criarRegra, ligarRegra, listarRegras, obterRegra, validarRegra, type NovaRegra } from './regras.ts'
import { criarRetencao } from './retencao.ts'
import { criarTelegram } from './telegram.ts'
import { criarToken } from './token.ts'
import { criarSaude } from './saude.ts'
import { palavraCasa } from '../shared/casamento.ts'
import { motivoDe } from './meta.ts'
import { HORA } from '../shared/tempo.ts'
import { TAMANHO_PAGINA } from '../shared/limites.ts'

const env = process.env
const PORTA = Number(env.PORTA ?? 3340)
const DADOS = resolve(env.DADOS ?? './dados')
const APP_SECRET = env.APP_SECRET ?? ''
const VERIFY_TOKEN = env.VERIFY_TOKEN ?? ''
const PRODUCAO = env.NODE_ENV === 'production'
const DIST = resolve(import.meta.dirname, '..', 'dist')

mkdirSync(DADOS, { recursive: true })
const banco = abrirBanco(join(DADOS, 'insta.db'))

type Conta = { id: string; usuario: string }
const conta = () => lerEstado<Conta>(banco, 'conta')

// ── módulos ──
const alertas = criarTelegram(env.TELEGRAM_TOKEN ?? '', env.TELEGRAM_CHAT_ID ?? '')
let token: ReturnType<typeof criarToken>
const graph = criarMetaGraph(() => conta()?.id ?? null, () => token.atual())
token = criarToken({ banco, meta: graph.meta, alertas })
const atendimento = criarAtendimento({ banco, meta: graph.meta, alertas, contaId: () => conta()?.id ?? '' })
const retencao = criarRetencao(banco)
const painel = criarPainel(banco)
const acesso = criarAcesso(banco, env.SENHA_HASH ?? '')
const saude = criarSaude({ banco, alertas })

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

/** IP do cliente: o Caddy (único que alcança 127.0.0.1) acrescenta o IP real ao fim do X-Forwarded-For. */
const cliente = (req: IncomingMessage) =>
  String(req.headers['x-forwarded-for'] ?? '').split(',').pop()?.trim() || req.socket.remoteAddress || ''

/** Detalhe para o painel, dizendo se o Reenvio ainda é possível. */
const detalhe = (tipo: 'pedido' | 'sem_envio', id: number, agora: number) => {
  const d = painel.detalhe(tipo, id)
  return d && { ...d, podeReenviar: tipo === 'pedido' && atendimento.podeReenviar(id, agora),
    orientacao: tipo === 'pedido' ? atendimento.orientacao(id, agora) : null }
}

const COOKIE = 'sessao'
const atributosCookie = `Path=/; HttpOnly; SameSite=Strict${PRODUCAO ? '; Secure' : ''}`

const TIPOS: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2', '.png': 'image/png', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json',
}

/** Arquivo dentro de dist/, ou null (caminho malformado ou fora da pasta). */
function arquivoDoPainel(caminhoUrl: string): string | null {
  let decodificado: string
  try { decodificado = decodeURIComponent(caminhoUrl) } catch { return null }
  const arquivo = resolve(DIST, '.' + decodificado)
  const rel = relative(DIST, arquivo)
  if (rel.startsWith('..') || isAbsolute(rel)) return null
  return existsSync(arquivo) && !statSync(arquivo).isDirectory() ? arquivo : null
}

function servirArquivo(res: ServerResponse, caminhoUrl: string) {
  const arquivo = arquivoDoPainel(caminhoUrl) ?? join(DIST, 'index.html')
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
  const enviados = retencao.enviadosPorRegra()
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
    saude.registrarEvento(agora)
    // cada evento é atômico; se algum falhar, responde 500 e a Meta reenvia (os já gravados viram "duplicado")
    let falhou = false
    for (const e of lerEventos(payload)) {
      try { atendimento.receber(e, agora) } catch (erro) { falhou = true; console.error('[webhook] evento', e.id, erro) }
    }
    res.writeHead(falhou ? 500 : 200)
    res.end()
    void atendimento.processarFila(agora).catch(console.error) // envia já, sem esperar o próximo ciclo
    return
  }

  if (!url.pathname.startsWith('/api/')) return servirArquivo(res, url.pathname)

  // API do painel
  if (req.method !== 'GET' && req.headers['x-painel'] !== '1') return json(res, 403, { erro: 'Requisição recusada' })
  const corpoJson = async () => {
    try { return JSON.parse((await lerCorpo(req)).toString('utf8') || '{}') as Record<string, unknown> } catch { return {} }
  }

  if (rota === 'POST /api/entrar') {
    const r = acesso.entrar(String((await corpoJson()).senha ?? ''), agora, cliente(req))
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
      temRegra: algumaRegra(banco),
      temRegraLigada: algumaLigada(banco),
      ultimoEvento: saude.ultimoEvento(),
    })
  }
  if (rota === 'GET /api/pedidos') {
    const filtro = url.searchParams.get('filtro') === 'falhas' ? 'falhas' : 'todos'
    const [criadoEm, tipo, id] = (url.searchParams.get('antes') ?? '').split(',')
    const antes = criadoEm && id && (tipo === 'pedido' || tipo === 'sem_envio') ? { criadoEm: Number(criadoEm), tipo, id: Number(id) } as const : undefined
    return json(res, 200, painel.lista(filtro, TAMANHO_PAGINA, antes))
  }
  let m = /^GET \/api\/(pedido|sem_envio)\/(\d+)$/.exec(rota)
  if (m) {
    const d = detalhe(m[1] as 'pedido' | 'sem_envio', Number(m[2]), agora)
    return d ? json(res, 200, d) : json(res, 404, { erro: 'Não encontrado (pode ter sido apagado após 90 dias)' })
  }
  m = /^POST \/api\/pedido\/(\d+)\/reenviar$/.exec(rota)
  if (m) {
    const ok = atendimento.reenviar(Number(m[1]), agora)
    if (ok) await atendimento.processarFila(agora)
    return ok
      ? json(res, 200, detalhe('pedido', Number(m[1]), Date.now()))
      : json(res, 409, { erro: 'Só dá para reenviar um envio que falhou há menos de 7 dias' })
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
    if (id === undefined) return json(res, 201, criarRegra(banco, nova, agora))
    atualizarRegra(banco, id, nova)
    return json(res, 200, obterRegra(banco, id))
  }
  m = /^POST \/api\/regras\/(\d+)\/ligar$/.exec(rota)
  if (m) {
    const id = Number(m[1])
    if (!obterRegra(banco, id)) return json(res, 404, { erro: 'Regra não encontrada' })
    const recusa = ligarRegra(banco, id, (await corpoJson()).ligada === true, agora)
    return recusa ? json(res, 409, { erro: recusa }) : json(res, 200, obterRegra(banco, id))
  }
  if (rota === 'POST /api/regras/testar') {
    const c = await corpoJson()
    return json(res, 200, { dispara: palavraCasa(String(c.texto ?? ''), String(c.palavra ?? '')) })
  }
  if (rota === 'GET /api/posts') {
    try {
      return json(res, 200, await graph.posts())
    } catch (e) {
      return json(res, 502, { erro: motivoDe(e, 'Não consegui buscar os posts') })
    }
  }

  if (rota === 'GET /api/conta') {
    return json(res, 200, { conta: conta(), token: token.estado(agora), telegram: alertas.configurado, ultimoEvento: saude.ultimoEvento() })
  }
  if (rota === 'POST /api/conta/token') {
    const novo = String((await corpoJson()).token ?? '').trim()
    if (!novo) return json(res, 422, { erro: 'Cole o token gerado no painel da Meta' })
    try {
      const quem = await graph.quemSou(novo)
      gravarEstado(banco, 'conta', quem)
      await token.conectar(novo, agora)
      return json(res, 200, { conta: quem, token: token.estado(agora) })
    } catch (e) {
      return json(res, 422, { erro: motivoDe(e, 'Não consegui validar o token') })
    }
  }
  if (rota === 'POST /api/conta/renovar') {
    const r = await token.renovar(agora)
    return r.ok ? json(res, 200, token.estado(agora)) : json(res, 502, { erro: r.erro })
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
  // só scripts e estilos do próprio painel; imagens também do CDN do Instagram (miniaturas dos posts)
  res.setHeader('Content-Security-Policy', "default-src 'self'; img-src 'self' data: https:; style-src 'self' 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'; object-src 'none'")
  if (PRODUCAO) res.setHeader('Strict-Transport-Security', 'max-age=31536000')
  res.setHeader('X-Frame-Options', 'DENY')
  rotear(req, res).catch((e) => {
    console.error(e)
    if (!res.headersSent) json(res, 500, { erro: 'Erro interno; tente de novo' })
  })
})

// ── agendador: os módulos só recebem "agora" ──
setInterval(() => void atendimento.processarFila(Date.now()).catch(console.error), 15_000)
async function tarefasDiarias() {
  const agora = Date.now()
  await token.garantir(agora)
  retencao.purgar(agora)
  await saude.verificar(agora)
}
setInterval(() => void tarefasDiarias().catch(console.error), HORA)
void tarefasDiarias().catch(console.error)

servidor.listen(PORTA, '127.0.0.1', () => console.log(`insta-autoresposta em http://127.0.0.1:${PORTA}`))
