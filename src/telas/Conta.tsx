import { useEffect, useState, type FormEvent } from 'react'
import { ArrowLeft } from 'lucide-react'
import { api, dataHora, mensagemDe, plural, quando, type Conta as DadosConta, type EstadoToken } from '../api.ts'
import type { Nav } from '../App.tsx'
import { Falha } from './Inicio.tsx'

function textoToken(t: EstadoToken) {
  if (t.situacao === 'sem_token') return 'Nenhuma conta conectada.'
  if (t.situacao === 'vencido') return 'Token vencido. Gere um novo na Meta e cole abaixo.'
  if (!t.confirmada) return 'Conectado. A Meta só informa a validade real depois de 24 h; o app confirma sozinho.'
  const validade = `Vale até ${dataHora(t.expiraEm)} (${plural(t.diasRestantes, 'dia', 'dias')}).`
  return t.situacao === 'erro' ? `${validade} A última renovação falhou: ${t.erro}` : `${validade} Renova sozinho quando faltar menos de 30 dias.`
}

export function Conta({ nav, aoSair }: { nav: Nav; aoSair: () => void }) {
  const [d, setD] = useState<DadosConta | null>(null)
  const [erro, setErro] = useState('')
  const [novoToken, setNovoToken] = useState('')
  const [erroToken, setErroToken] = useState('')
  const [ocupado, setOcupado] = useState<'' | 'conectar' | 'renovar' | 'telegram'>('')

  const carregar = () => api<DadosConta>('/conta').then(setD, (e) => setErro(mensagemDe(e)))
  useEffect(() => { carregar() }, [])

  async function executar(qual: typeof ocupado, f: () => Promise<void>) {
    setOcupado(qual)
    try { await f() } catch (e) { nav.avisar({ texto: mensagemDe(e, 'Algo deu errado') }) } finally { setOcupado('') }
  }

  async function conectar(e: FormEvent) {
    e.preventDefault()
    setErroToken('')
    setOcupado('conectar')
    try {
      const r = await api<{ conta: { usuario: string } }>('/conta/token', { metodo: 'POST', corpo: { token: novoToken } })
      setNovoToken('')
      nav.avisar({ texto: `Conta @${r.conta.usuario} conectada.` })
      await carregar()
    } catch (err) {
      setErroToken(mensagemDe(err, 'Não consegui conectar'))
    } finally {
      setOcupado('')
    }
  }

  return (
    <>
      <button className="voltar" onClick={nav.voltar}><ArrowLeft size={18} aria-hidden />Voltar</button>
      {erro ? <Falha texto={erro} tentar={carregar} /> : !d ? <p className="carregando">Carregando…</p> : (
        <>
          <section className="secao" style={{ marginTop: 'var(--e3)' }} aria-labelledby="t-insta">
            <h2 id="t-insta">Instagram</h2>
            <dl className="ficha">
              <dt>Conta</dt><dd>{d.conta ? `@${d.conta.usuario}` : 'Não conectada'}</dd>
              <dt>Token</dt><dd>{textoToken(d.token)}</dd>
              <dt>Último comentário recebido</dt><dd className="num">{d.ultimoEvento ? quando(d.ultimoEvento) : 'Nenhum ainda'}</dd>
            </dl>
            {d.token.situacao !== 'sem_token' && d.token.situacao !== 'vencido' && (
              <div className="botoes">
                <button className="botao secundario" disabled={!!ocupado}
                  onClick={() => executar('renovar', async () => { await api('/conta/renovar', { metodo: 'POST' }); nav.avisar({ texto: 'Token renovado.' }); await carregar() })}>
                  {ocupado === 'renovar' ? 'Renovando…' : 'Renovar agora'}
                </button>
              </div>
            )}
            <details className="trocar" open={!d.conta}>
            <summary>{d.conta ? 'Trocar o token' : 'Conectar a conta'}</summary>
            <form onSubmit={conectar} style={{ marginTop: 'var(--e3)' }}>
              <label className="campo">
                <span>Token do Instagram</span>
                <input
                  className="entrada" type="password" autoComplete="off" value={novoToken}
                  onChange={(e) => setNovoToken(e.target.value)} aria-invalid={!!erroToken} aria-describedby="ajuda-token"
                />
                <span className="ajuda" id="ajuda-token">
                  No painel de desenvolvedor da Meta, abra o app › Instagram › Configuração da API › Gerar token, e cole aqui.
                </span>
                {erroToken && <span className="erro" role="alert">{erroToken}</span>}
              </label>
              <button className="botao" disabled={!novoToken.trim() || !!ocupado}>{ocupado === 'conectar' ? 'Conectando…' : 'Conectar'}</button>
            </form>
            </details>
          </section>

          <section className="secao" aria-labelledby="t-alertas">
            <h2 id="t-alertas">Alertas no Telegram</h2>
            <div className="vazio">
              <p>{d.telegram ? 'Ligado. Você recebe uma mensagem no Telegram quando um direct não sai ou o token não renova.' : 'Desligado: sem isso você só descobre uma falha abrindo o painel. Para ligar, quem cuida do servidor informa o robô e o chat do Telegram (TELEGRAM_TOKEN e TELEGRAM_CHAT_ID).'}</p>
              {d.telegram && (
                <button className="botao secundario" disabled={!!ocupado}
                  onClick={() => executar('telegram', async () => { await api('/conta/testar-telegram', { metodo: 'POST' }); nav.avisar({ texto: 'Mensagem de teste enviada. Confira o Telegram.' }) })}>
                  {ocupado === 'telegram' ? 'Enviando…' : 'Enviar teste'}
                </button>
              )}
            </div>
          </section>

          <section className="secao">
            <button className="botao secundario largo" onClick={async () => { await api('/sair', { metodo: 'POST' }).catch(() => {}); aoSair() }}>
              Sair
            </button>
          </section>
        </>
      )}
    </>
  )
}
