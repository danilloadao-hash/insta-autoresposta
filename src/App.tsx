import { useCallback, useEffect, useRef, useState } from 'react'
import { House, Inbox, ListChecks, UserRound } from 'lucide-react'
import { api, quandoPerderSessao } from './api.ts'
import { Entrar } from './telas/Entrar.tsx'
import { Inicio } from './telas/Inicio.tsx'
import { Pedidos, DetalheItem } from './telas/Pedidos.tsx'
import { Regras, EditorRegra } from './telas/Regras.tsx'
import { Conta } from './telas/Conta.tsx'

export type Tela =
  | { nome: 'inicio' }
  | { nome: 'pedidos'; filtro?: 'todos' | 'falhas' }
  | { nome: 'detalhe'; tipo: 'pedido' | 'sem_envio'; id: number }
  | { nome: 'regras' }
  | { nome: 'regra'; id: number | 'nova' }
  | { nome: 'conta' }

export interface Aviso { texto: string; acao?: { rotulo: string; fazer: () => void } }

export interface Nav {
  ir: (t: Tela) => void
  voltar: () => void
  avisar: (a: Aviso) => void
  marcarFalhas: (n: number) => void
}

const abaDe = (t: Tela): 'inicio' | 'pedidos' | 'regras' | null =>
  t.nome === 'inicio' ? 'inicio' : t.nome === 'pedidos' || t.nome === 'detalhe' ? 'pedidos' : t.nome === 'regras' || t.nome === 'regra' ? 'regras' : null

export function App() {
  const [sessao, setSessao] = useState<boolean | null>(null)
  const [pilha, setPilha] = useState<Tela[]>([{ nome: 'inicio' }])
  const [aviso, setAviso] = useState<Aviso | null>(null)
  const [saindo, setSaindo] = useState(false)
  const [falhas, setFalhas] = useState(0)
  const temporizador = useRef<number>(0)
  const tela = pilha[pilha.length - 1]

  useEffect(() => {
    quandoPerderSessao(() => setSessao(false))
    api('/inicio').then(() => setSessao(true), () => setSessao(false))
  }, [])

  const avisar = useCallback((a: Aviso) => {
    window.clearTimeout(temporizador.current)
    setAviso(a)
    setSaindo(false)
    // sai pelo mesmo caminho por onde entrou (desce e some), depois desmonta
    temporizador.current = window.setTimeout(() => {
      setSaindo(true)
      temporizador.current = window.setTimeout(() => setAviso(null), 200)
    }, a.acao ? 6000 : 3500)
  }, [])

  const nav: Nav = {
    ir: (t) => {
      setPilha((p) => (['inicio', 'pedidos', 'regras'].includes(t.nome) ? [t] : [...p, t]))
      window.scrollTo(0, 0)
    },
    voltar: () => setPilha((p) => (p.length > 1 ? p.slice(0, -1) : p)),
    avisar,
    marcarFalhas: setFalhas,
  }

  if (sessao === null) return <p className="carregando app">Carregando…</p>
  if (!sessao) return <Entrar aoEntrar={() => { setSessao(true); setPilha([{ nome: 'inicio' }]) }} />

  const aba = abaDe(tela)
  const titulos: Record<Tela['nome'], string> = {
    inicio: 'Autoresposta', pedidos: 'Pedidos', detalhe: 'Pedido', regras: 'Regras', regra: 'Regra', conta: 'Conta',
  }

  return (
    <>
      <div className="app">
        <header className="topo">
          <h1>{titulos[tela.nome]}</h1>
          {tela.nome !== 'conta' && (
            <button className="icone-botao" onClick={() => nav.ir({ nome: 'conta' })} aria-label="Conta, token e alertas">
              <UserRound size={22} aria-hidden />
            </button>
          )}
        </header>
        <main>
          {tela.nome === 'inicio' && <Inicio nav={nav} />}
          {tela.nome === 'pedidos' && <Pedidos nav={nav} filtroInicial={tela.filtro ?? 'todos'} />}
          {tela.nome === 'detalhe' && <DetalheItem nav={nav} tipo={tela.tipo} id={tela.id} />}
          {tela.nome === 'regras' && <Regras nav={nav} />}
          {tela.nome === 'regra' && <EditorRegra nav={nav} id={tela.id} />}
          {tela.nome === 'conta' && <Conta nav={nav} aoSair={() => setSessao(false)} />}
        </main>
      </div>

      {aviso && (
        <div className="aviso-flutuante" data-saindo={saindo || undefined} role="status">
          <p>{aviso.texto}</p>
          {aviso.acao && (
            <button onClick={() => { aviso.acao!.fazer(); setAviso(null) }}>{aviso.acao.rotulo}</button>
          )}
        </div>
      )}

      <div className="abas">
        <nav aria-label="Seções">
          <button className="aba" aria-current={aba === 'inicio' ? 'page' : undefined} onClick={() => nav.ir({ nome: 'inicio' })}>
            <House size={22} aria-hidden />Início
          </button>
          <button className="aba" aria-current={aba === 'pedidos' ? 'page' : undefined} onClick={() => nav.ir({ nome: 'pedidos' })}>
            <span className="marca">
              <Inbox size={22} aria-hidden />
              {falhas > 0 && <span className="ponto" />}
            </span>
            Pedidos{falhas > 0 && <span className="oculto"> ({falhas} com falha)</span>}
          </button>
          <button className="aba" aria-current={aba === 'regras' ? 'page' : undefined} onClick={() => nav.ir({ nome: 'regras' })}>
            <ListChecks size={22} aria-hidden />Regras
          </button>
        </nav>
      </div>
    </>
  )
}
