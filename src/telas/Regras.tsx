import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ArrowLeft, Info, Plus, X } from 'lucide-react'
import { api, ErroApi, plural, type Escopo, type Post, type Regra } from '../api.ts'
import type { Nav } from '../App.tsx'
import { Falha } from './Inicio.tsx'

const LIMITE = 1000

export function Regras({ nav }: { nav: Nav }) {
  const [regras, setRegras] = useState<Regra[] | null>(null)
  const [erro, setErro] = useState('')

  const carregar = () =>
    api<Regra[]>('/regras').then(setRegras, (e) => setErro(e instanceof ErroApi ? e.message : 'Não consegui carregar'))
  useEffect(() => { carregar() }, [])

  async function ligar(r: Regra, ligada: boolean, desfazendo = false) {
    setRegras((l) => l?.map((x) => (x.id === r.id ? { ...x, ligada } : x)) ?? null)
    try {
      await api(`/regras/${r.id}/ligar`, { metodo: 'POST', corpo: { ligada } })
      if (!ligada && !desfazendo)
        nav.avisar({
          texto: `“${r.palavra}” desligada. Comentários feitos enquanto estiver desligada não serão respondidos.`,
          acao: { rotulo: 'Desfazer', fazer: () => ligar(r, true, true) },
        })
      else if (ligada && !desfazendo) nav.avisar({ texto: `“${r.palavra}” ligada.` })
    } catch (e) {
      setRegras((l) => l?.map((x) => (x.id === r.id ? { ...x, ligada: !ligada } : x)) ?? null)
      nav.avisar({ texto: e instanceof ErroApi ? e.message : 'Não consegui mudar a Regra' })
    }
  }

  if (erro) return <Falha texto={erro} tentar={carregar} />
  if (!regras) return <p className="carregando">Carregando…</p>

  return (
    <>
      {regras.length ? (
        <ul className="lista">
          {regras.map((r) => (
            <li key={r.id} className="regra" data-ligada={r.ligada}>
              <button className="regra-corpo" onClick={() => nav.ir({ nome: 'regra', id: r.id })}>
                <span className="regra-palavra">{r.palavra}</span>
                <span className="regra-meta num">
                  {r.escopo.tipo === 'todos' ? 'Todos os posts' : 'Um post'} · {plural(r.enviadosTotal, 'enviado', 'enviados')}
                  {!r.ligada && ' · desligada'}
                </span>
              </button>
              <button
                className="interruptor" role="switch" aria-checked={r.ligada}
                aria-label={`${r.ligada ? 'Desligar' : 'Ligar'} a Regra ${r.palavra}`}
                onClick={() => ligar(r, !r.ligada)}
              />
            </li>
          ))}
        </ul>
      ) : (
        <div className="vazio">
          <p>Uma Regra diz: quando alguém comentar esta palavra, mande esta mensagem no direct.</p>
        </div>
      )}
      <div className="botoes">
        <button className="botao largo" onClick={() => nav.ir({ nome: 'regra', id: 'nova' })}>
          <Plus size={20} aria-hidden />Nova Regra
        </button>
      </div>
    </>
  )
}

interface Form { palavra: string; mensagem: string; frasesPublicas: string[]; escopo: Escopo }
const VAZIO: Form = { palavra: '', mensagem: '', frasesPublicas: ['Te mandei no direct! 📩'], escopo: { tipo: 'todos' } }
const chaveRascunho = (id: number | 'nova') => `rascunho-regra-${id}`

export function EditorRegra({ nav, id }: { nav: Nav; id: number | 'nova' }) {
  const [form, setForm] = useState<Form | null>(null)
  const original = useRef<string>('')
  const [erros, setErros] = useState<Record<string, string>>({})
  const [salvando, setSalvando] = useState(false)
  const [teste, setTeste] = useState('')
  const [dispara, setDispara] = useState<boolean | null>(null)
  const [posts, setPosts] = useState<Post[] | null>(null)
  const [erroPosts, setErroPosts] = useState('')

  // carrega a Regra (ou o rascunho guardado, se houver)
  useEffect(() => {
    const rascunho = localStorage.getItem(chaveRascunho(id))
    const comecar = (base: Form) => {
      original.current = JSON.stringify(base)
      setForm(rascunho ? JSON.parse(rascunho) : base)
      if (rascunho) nav.avisar({ texto: 'Continuando o rascunho que você não salvou.' })
    }
    if (id === 'nova') comecar(VAZIO)
    else
      api<Regra[]>('/regras').then((l) => {
        const r = l.find((x) => x.id === id)
        if (r) comecar({ palavra: r.palavra, mensagem: r.mensagem, frasesPublicas: r.frasesPublicas, escopo: r.escopo })
      })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  // guarda rascunho a cada alteração
  useEffect(() => {
    if (!form) return
    if (JSON.stringify(form) === original.current) localStorage.removeItem(chaveRascunho(id))
    else localStorage.setItem(chaveRascunho(id), JSON.stringify(form))
  }, [form, id])

  // teste ao vivo: este comentário dispararia a Regra?
  useEffect(() => {
    if (!form || !teste.trim() || !form.palavra.trim()) return setDispara(null)
    const t = window.setTimeout(() => {
      api<{ dispara: boolean }>('/regras/testar', { metodo: 'POST', corpo: { ...form, texto: teste } }).then((r) => setDispara(r.dispara), () => setDispara(null))
    }, 250)
    return () => window.clearTimeout(t)
  }, [teste, form])

  useEffect(() => {
    if (form?.escopo.tipo !== 'post' || posts) return
    api<Post[]>('/posts').then(setPosts, (e) => setErroPosts(e instanceof ErroApi ? e.message : 'Não consegui buscar os posts'))
  }, [form?.escopo.tipo, posts])

  if (!form) return <p className="carregando">Carregando…</p>
  const mudar = (p: Partial<Form>) => setForm({ ...form, ...p })

  async function salvar(e: FormEvent) {
    e.preventDefault()
    setSalvando(true)
    setErros({})
    try {
      await api(id === 'nova' ? '/regras' : `/regras/${id}`, { metodo: id === 'nova' ? 'POST' : 'PUT', corpo: form })
      localStorage.removeItem(chaveRascunho(id))
      nav.avisar({ texto: id === 'nova' ? 'Regra criada e ligada.' : 'Regra salva.' })
      nav.ir({ nome: 'regras' })
    } catch (err) {
      if (err instanceof ErroApi && err.erros) setErros(err.erros)
      else nav.avisar({ texto: err instanceof ErroApi ? err.message : 'Não consegui salvar' })
    } finally {
      setSalvando(false)
    }
  }

  function voltar() {
    if (JSON.stringify(form) !== original.current) nav.avisar({ texto: 'Rascunho guardado. Ele volta quando você abrir esta Regra.' })
    nav.voltar()
  }

  const passou = form.mensagem.length > LIMITE

  return (
    <form onSubmit={salvar} noValidate>
      <button type="button" className="voltar" onClick={voltar}><ArrowLeft size={18} aria-hidden />Voltar</button>

      <div style={{ marginTop: 'var(--e4)' }}>
        <label className="campo">
          <span>Palavra-chave</span>
          <input
            className="entrada" value={form.palavra} onChange={(e) => mudar({ palavra: e.target.value })}
            autoCapitalize="characters" autoComplete="off" spellCheck={false}
            aria-invalid={!!erros.palavra} aria-describedby="ajuda-palavra"
          />
          <span className="ajuda" id="ajuda-palavra">Uma palavra só. Maiúscula, minúscula e acento não fazem diferença.</span>
          {erros.palavra && <span className="erro" role="alert">{erros.palavra}</span>}
        </label>

        <fieldset className="campo" style={{ border: 0, padding: 0, margin: '0 0 var(--e5)' }}>
          <legend style={{ fontWeight: 600, marginBottom: 'var(--e1)', padding: 0 }}>Vale para</legend>
          <div className="escolha">
            <label>
              <input type="radio" name="escopo" checked={form.escopo.tipo === 'todos'} onChange={() => mudar({ escopo: { tipo: 'todos' } })} />
              <span>Todos os posts</span>
            </label>
            <label>
              <input type="radio" name="escopo" checked={form.escopo.tipo === 'post'} onChange={() => mudar({ escopo: { tipo: 'post', postId: '' } })} />
              <span>Um post</span>
            </label>
          </div>
          {form.escopo.tipo === 'post' && (
            erroPosts ? <span className="erro">{erroPosts}</span> : !posts ? <span className="ajuda">Buscando seus posts…</span> : (
              <div className="posts" role="group" aria-label="Escolha o post">
                {posts.map((p) => (
                  <button
                    key={p.id} type="button" className="post"
                    aria-pressed={form.escopo.tipo === 'post' && form.escopo.postId === p.id}
                    aria-label={p.legenda ? p.legenda.slice(0, 80) : `Post de ${p.data.slice(0, 10)}`}
                    onClick={() => mudar({ escopo: { tipo: 'post', postId: p.id } })}
                  >
                    {p.miniatura ? <img src={p.miniatura} alt="" loading="lazy" /> : <span className="sem-img">{p.legenda.slice(0, 40) || 'Sem prévia'}</span>}
                  </button>
                ))}
              </div>
            )
          )}
          {erros.escopo && <span className="erro" role="alert">{erros.escopo}</span>}
        </fieldset>

        <label className="campo">
          <span>
            Mensagem do direct
            <span className={`contador num${passou ? ' passou' : ''}`}>{form.mensagem.length}/{LIMITE}</span>
          </span>
          <textarea className="entrada" value={form.mensagem} onChange={(e) => mudar({ mensagem: e.target.value })} aria-invalid={!!erros.mensagem || passou} />
          {erros.mensagem && <span className="erro" role="alert">{erros.mensagem}</span>}
        </label>
        {id !== 'nova' && (
          <p className="aviso"><Info size={16} aria-hidden />Vale só para os próximos pedidos. Quem já recebeu não recebe de novo.</p>
        )}

        <fieldset className="campo" style={{ border: 0, padding: 0, margin: '0 0 var(--e5)' }}>
          <legend style={{ fontWeight: 600, marginBottom: 'var(--e1)', padding: 0 }}>Respostas públicas no comentário</legend>
          <span className="ajuda" style={{ marginTop: 0, marginBottom: 'var(--e2)' }}>Elas se alternam, para não parecer resposta automática.</span>
          {form.frasesPublicas.map((f, i) => (
            <div className="frase-linha" key={i}>
              <input
                className="entrada" value={f} aria-label={`Resposta pública ${i + 1}`}
                onChange={(e) => mudar({ frasesPublicas: form.frasesPublicas.map((x, j) => (j === i ? e.target.value : x)) })}
              />
              {form.frasesPublicas.length > 1 && (
                <button type="button" className="icone-botao" aria-label={`Remover resposta ${i + 1}`}
                  onClick={() => mudar({ frasesPublicas: form.frasesPublicas.filter((_, j) => j !== i) })}>
                  <X size={20} aria-hidden />
                </button>
              )}
            </div>
          ))}
          <button type="button" className="botao secundario" onClick={() => mudar({ frasesPublicas: [...form.frasesPublicas, ''] })}>
            <Plus size={18} aria-hidden />Outra resposta
          </button>
          {erros.frasesPublicas && <span className="erro" role="alert">{erros.frasesPublicas}</span>}
        </fieldset>

        <div className="teste">
          <label className="campo" style={{ marginBottom: 0 }}>
            <span>Testar um comentário</span>
            <input className="entrada" value={teste} onChange={(e) => setTeste(e.target.value)} placeholder="Ex.: quero o fluxo!" />
          </label>
          {dispara !== null && (
            <p className="teste-resultado" data-ok={dispara} aria-live="polite">
              {dispara ? 'Este comentário receberia a mensagem.' : 'Este comentário não dispararia a Regra.'}
            </p>
          )}
        </div>

        <button className="botao largo" disabled={salvando || passou}>
          {salvando ? 'Salvando…' : id === 'nova' ? 'Criar Regra' : 'Salvar Regra'}
        </button>
      </div>
    </form>
  )
}
