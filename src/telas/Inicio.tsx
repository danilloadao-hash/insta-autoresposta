import { useEffect, useState } from 'react'
import { api, mensagemDe, plural, type Inicio as DadosInicio } from '../api.ts'
import type { Nav, Tela } from '../App.tsx'
import { ListaItens } from './Pedidos.tsx'

interface Estado { tom: 'calmo' | 'falha' | 'atencao'; frase: string; detalhe?: string; destino?: Tela }

import { HORA } from '../../shared/tempo.ts'

/** O que o painel diz primeiro: a pendência mais importante, ou "Tudo certo." */
function estadoDe(d: DadosInicio, agora: number): Estado {
  if (!d.conta || d.token.situacao === 'sem_token')
    return { tom: 'atencao', frase: 'Conecte sua conta do Instagram.', detalhe: 'Sem isso, nenhum comentário é respondido.', destino: { nome: 'conta' } }
  if (d.token.situacao === 'vencido')
    return { tom: 'falha', frase: 'O token venceu.', detalhe: 'Nada está sendo enviado até você reconectar a conta.', destino: { nome: 'conta' } }
  if (d.falhasPendentes > 0)
    return {
      tom: 'falha',
      frase: `${plural(d.falhasPendentes, 'falha', 'falhas')} para reenviar.`,
      detalhe: 'Ainda dá tempo. Cada falha diz o motivo e o prazo.',
      destino: { nome: 'pedidos', filtro: 'falhas' },
    }
  if (d.token.situacao === 'erro')
    return { tom: 'atencao', frase: 'Não consegui renovar o token.', detalhe: `Vence em ${plural(d.token.diasRestantes, 'dia', 'dias')}. Tente renovar na Conta.`, destino: { nome: 'conta' } }
  if (d.token.diasRestantes <= 7)
    return { tom: 'atencao', frase: `O token vence em ${plural(d.token.diasRestantes, 'dia', 'dias')}.`, detalhe: 'Renove na Conta para não parar de responder.', destino: { nome: 'conta' } }
  if (!d.temRegra)
    return { tom: 'atencao', frase: 'Crie sua primeira Regra.', detalhe: 'Escolha a palavra e a mensagem do direct.', destino: { nome: 'regra', id: 'nova' } }
  if (!d.temRegraLigada)
    return { tom: 'atencao', frase: 'Todas as Regras estão desligadas.', detalhe: 'Nenhum comentário será respondido até você ligar uma.', destino: { nome: 'regras' } }
  if (d.ultimoEvento && agora - d.ultimoEvento > 24 * HORA)
    return { tom: 'atencao', frase: 'Nenhum comentário chegou em 24 h.', detalhe: 'Se você postou nesse período, confira o webhook na Meta.', destino: { nome: 'conta' } }
  return {
    tom: 'calmo',
    frase: 'Tudo certo.',
    detalhe: d.hoje.enviados ? `${plural(d.hoje.enviados, 'direct enviado', 'directs enviados')} hoje.` : 'Os comentários com a palavra serão respondidos sozinhos.',
  }
}

export function Inicio({ nav }: { nav: Nav }) {
  const [d, setD] = useState<DadosInicio | null>(null)
  const [erro, setErro] = useState('')
  const [confirmando, setConfirmando] = useState(false)
  const [reenviando, setReenviando] = useState(false)

  const carregar = () =>
    api<DadosInicio>('/inicio').then(
      (dados) => { setD(dados); setErro(''); nav.marcarFalhas(dados.falhasPendentes) },
      (e) => setErro(mensagemDe(e)),
    )

  useEffect(() => {
    carregar()
    // atualiza a cada 30 s só com a aba visível; ao voltar para a aba, atualiza na hora
    const t = window.setInterval(() => document.visibilityState === 'visible' && carregar(), 30_000)
    const aoVoltar = () => document.visibilityState === 'visible' && carregar()
    document.addEventListener('visibilitychange', aoVoltar)
    return () => { window.clearInterval(t); document.removeEventListener('visibilitychange', aoVoltar) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function reenviarTodas() {
    setReenviando(true)
    try {
      const r = await api<{ reenviados: number }>('/reenviar-falhas', { metodo: 'POST' })
      nav.avisar({ texto: `${plural(r.reenviados, 'envio voltou', 'envios voltaram')} para a fila.` })
      setConfirmando(false)
      await carregar()
    } catch (e) {
      nav.avisar({ texto: mensagemDe(e, 'Não consegui reenviar') })
    } finally {
      setReenviando(false)
    }
  }

  if (!d) return erro ? <Falha texto={erro} tentar={carregar} /> : <p className="carregando">Carregando…</p>
  const e = estadoDe(d, Date.now())
  const Faixa = e.destino ? 'button' : 'section'

  return (
    <>
      <Faixa className="faixa" data-tom={e.tom} onClick={e.destino ? () => nav.ir(e.destino!) : undefined} aria-live="polite">
        <p className="faixa-frase">{e.frase}</p>
        {e.detalhe && <p className="faixa-detalhe">{e.detalhe}</p>}
      </Faixa>

      {d.falhasPendentes > 0 && d.conta && d.token.situacao !== "vencido" && (
        <div className="botoes" style={{ marginTop: 'calc(-1 * var(--e3))' }}>
          {confirmando ? (
            <>
              <button className="botao" onClick={reenviarTodas} disabled={reenviando}>
                {reenviando ? 'Reenviando…' : `Sim, reenviar ${plural(d.falhasPendentes, 'falha', 'falhas')}`}
              </button>
              <button className="botao secundario" onClick={() => setConfirmando(false)} disabled={reenviando}>Cancelar</button>
            </>
          ) : (
            <>
              <button className="botao" onClick={() => nav.ir({ nome: 'pedidos', filtro: 'falhas' })}>Ver falhas</button>
              <button className="botao secundario" onClick={() => setConfirmando(true)}>
                Reenviar {plural(d.falhasPendentes, 'falha', 'falhas')}
              </button>
            </>
          )}
        </div>
      )}

      <section className="secao" aria-labelledby="t-numeros">
        <h2 id="t-numeros">Números</h2>
        <div className="numeros num" role="table">
          <div role="row">
            <span className="cab" role="columnheader"><span className="so-leitor">Tipo</span></span>
            <span className="cab val" role="columnheader" style={{ fontSize: 'var(--t-1)' }}>Hoje</span>
            <span className="cab val" role="columnheader" style={{ fontSize: 'var(--t-1)' }}>7 dias</span>
          </div>
          <div role="row"><span role="rowheader">Pedidos</span><span className="val" role="cell">{d.hoje.pedidos}</span><span className="val" role="cell">{d.seteDias.pedidos}</span></div>
          <div role="row"><span role="rowheader">Enviados</span><span className="val" role="cell">{d.hoje.enviados}</span><span className="val" role="cell">{d.seteDias.enviados}</span></div>
          <div role="row">
            <span role="rowheader">Falhas</span>
            <span className={`val${d.hoje.falhas ? ' falha' : ''}`} role="cell">{d.hoje.falhas}</span>
            <span className={`val${d.seteDias.falhas ? ' falha' : ''}`} role="cell">{d.seteDias.falhas}</span>
          </div>
        </div>
      </section>

      <section className="secao" aria-labelledby="t-ultimos">
        <h2 id="t-ultimos">Últimos pedidos</h2>
        {d.ultimos.length ? (
          <>
            <ListaItens itens={d.ultimos} nav={nav} />
            <div className="botoes"><button className="botao secundario" onClick={() => nav.ir({ nome: 'pedidos' })}>Ver todos</button></div>
          </>
        ) : (
          <div className="vazio"><p>Quando alguém comentar a palavra de uma Regra, o pedido aparece aqui.</p></div>
        )}
      </section>
    </>
  )
}

export function Falha({ texto, tentar }: { texto: string; tentar: () => void }) {
  return (
    <div className="vazio" role="alert">
      <p>{texto}</p>
      <button className="botao secundario" onClick={tentar}>Tentar de novo</button>
    </div>
  )
}
