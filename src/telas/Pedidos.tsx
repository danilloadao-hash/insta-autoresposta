import { useEffect, useState } from 'react'
import { ArrowLeft, Check, Clock, MinusCircle, TriangleAlert } from 'lucide-react'
import { api, dataHora, mensagemDe, plural, quando, type Detalhe, type Item, type Status } from '../api.ts'
import type { Nav } from '../App.tsx'
import { TAMANHO_PAGINA } from '../../shared/limites.ts'
import { Falha } from './Inicio.tsx'

const ROTULO: Record<Status, string> = { enviado: 'Enviado', falhou: 'Falhou', na_fila: 'Na fila', sem_envio: 'Sem envio' }
const ICONE = { enviado: Check, falhou: TriangleAlert, na_fila: Clock, sem_envio: MinusCircle }

export function Selo({ status }: { status: Status }) {
  const Icone = ICONE[status]
  return (
    <span className="status" data-s={status}>
      <Icone size={15} aria-hidden strokeWidth={2.5} />
      {ROTULO[status]}
    </span>
  )
}

export function ListaItens({ itens, nav }: { itens: Item[]; nav: Nav }) {
  return (
    <ul className="lista">
      {itens.map((i) => (
        <li key={`${i.tipo}-${i.id}`}>
          <button className="item" aria-label={`@${i.pessoaUsuario}, ${ROTULO[i.status]}, ${quando(i.criadoEm)}`} onClick={() => nav.ir({ nome: 'detalhe', tipo: i.tipo, id: i.id })}>
            <span className="item-quem">@{i.pessoaUsuario}</span>
            <Selo status={i.status} />
            <span className="item-texto">
              <span className="item-quando num">{quando(i.criadoEm)}</span> · {i.palavra} · “{i.comentarioTexto}”
            </span>
          </button>
        </li>
      ))}
    </ul>
  )
}

export function Pedidos({ nav, filtroInicial }: { nav: Nav; filtroInicial: 'todos' | 'falhas' }) {
  const [filtro, setFiltro] = useState(filtroInicial)
  const [itens, setItens] = useState<Item[] | null>(null)
  const [fim, setFim] = useState(false)
  const [erro, setErro] = useState('')
  const [carregandoMais, setCarregandoMais] = useState(false)

  const buscar = (antes?: Item) =>
    api<Item[]>(`/pedidos?filtro=${filtro}${antes ? `&antes=${antes.criadoEm},${antes.tipo},${antes.id}` : ''}`)

  const carregar = () => {
    setItens(null)
    setErro('')
    buscar().then((l) => { setItens(l); setFim(l.length < TAMANHO_PAGINA) }, (e) => setErro(mensagemDe(e)))
  }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(carregar, [filtro])

  async function mais() {
    if (!itens?.length) return
    setCarregandoMais(true)
    try {
      const l = await buscar(itens[itens.length - 1])
      setItens([...itens, ...l])
      setFim(l.length < TAMANHO_PAGINA)
    } catch (e) {
      nav.avisar({ texto: mensagemDe(e, 'Não consegui carregar mais') })
    } finally {
      setCarregandoMais(false)
    }
  }

  return (
    <>
      <div className="filtro" role="group" aria-label="Mostrar">
        <button aria-pressed={filtro === 'todos'} onClick={() => setFiltro('todos')}>Todos</button>
        <button aria-pressed={filtro === 'falhas'} onClick={() => setFiltro('falhas')}>Falhas</button>
      </div>
      {erro ? (
        <Falha texto={erro} tentar={carregar} />
      ) : !itens ? (
        <p className="carregando">Carregando…</p>
      ) : !itens.length ? (
        <div className="vazio">
          <p>{filtro === 'falhas' ? 'Nenhuma falha. Todos os pedidos foram enviados ou estão na fila.' : 'Nenhum pedido ainda. Eles aparecem aqui quando alguém comenta a palavra de uma Regra.'}</p>
        </div>
      ) : (
        <>
          <ListaItens itens={itens} nav={nav} />
          {!fim && (
            <div className="botoes">
              <button className="botao secundario largo" onClick={mais} disabled={carregandoMais}>
                {carregandoMais ? 'Carregando…' : 'Mostrar mais antigos'}
              </button>
            </div>
          )}
        </>
      )}
    </>
  )
}

export function DetalheItem({ nav, tipo, id }: { nav: Nav; tipo: 'pedido' | 'sem_envio'; id: number }) {
  const [d, setD] = useState<Detalhe | null>(null)
  const [erro, setErro] = useState('')
  const [reenviando, setReenviando] = useState(false)

  const carregar = () =>
    api<Detalhe>(`/${tipo}/${id}`).then(setD, (e) => setErro(mensagemDe(e)))
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { carregar() }, [tipo, id])

  async function reenviar() {
    setReenviando(true)
    try {
      const novo = await api<Detalhe>(`/pedido/${id}/reenviar`, { metodo: 'POST' })
      setD(novo)
      nav.avisar({ texto: novo.status === 'enviado' ? 'Reenviado.' : novo.status === 'falhou' ? 'Falhou de novo. Veja o motivo.' : 'Voltou para a fila.' })
    } catch (e) {
      nav.avisar({ texto: mensagemDe(e, 'Não consegui reenviar') })
    } finally {
      setReenviando(false)
    }
  }

  return (
    <>
      <button className="voltar" onClick={nav.voltar}><ArrowLeft size={18} aria-hidden />Voltar</button>
      {erro ? <Falha texto={erro} tentar={carregar} /> : !d ? <p className="carregando">Carregando…</p> : (
        <section className="secao" style={{ marginTop: 'var(--e3)' }}>
          <h2 style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', fontSize: 'var(--t2)' }}>
            @{d.pessoaUsuario} <Selo status={d.status} />
          </h2>
          {d.motivo && <p className={d.status === 'sem_envio' ? 'aviso' : 'motivo'}>{d.motivo}</p>}
          {d.orientacao && (
            <div className="orientacao">
              <p>{d.orientacao.texto}</p>
              {d.orientacao.irPara === 'conta' && (
                <button className="botao secundario" onClick={() => nav.ir({ nome: 'conta' })}>Ir para Conta</button>
              )}
            </div>
          )}
          {d.status === 'na_fila' && d.proximaTentativaEm && (
            <p className="aviso">Nova tentativa {dataHora(d.proximaTentativaEm)} ({plural(d.tentativas, 'tentativa feita', 'tentativas feitas')}).</p>
          )}
          <dl className="ficha">
            <dt>Comentário</dt><dd>“{d.comentarioTexto}”</dd>
            <dt>Regra</dt><dd>{d.palavra}</dd>
            <dt>Recebido</dt><dd className="num">{dataHora(d.criadoEm)}</dd>
            {d.enviadoEm && (<><dt>Enviado</dt><dd className="num">{dataHora(d.enviadoEm)}</dd></>)}
            {d.mensagem && (<><dt>Mensagem do direct</dt><dd>{d.mensagem}</dd></>)}
            {d.status === 'enviado' && (<><dt>Resposta pública</dt><dd>{d.respostaPublica ?? 'Não publicada (o comentário pode ter sido apagado).'}</dd></>)}
          </dl>
          {d.podeReenviar && (
            <div className="botoes">
              <button className="botao largo" onClick={reenviar} disabled={reenviando}>{reenviando ? 'Enviando…' : 'Reenviar'}</button>
            </div>
          )}
        </section>
      )}
    </>
  )
}
