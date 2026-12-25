import { useState, type FormEvent } from 'react'
import { api, ErroApi } from '../api.ts'

export function Entrar({ aoEntrar }: { aoEntrar: () => void }) {
  const [senha, setSenha] = useState('')
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)

  async function enviar(e: FormEvent) {
    e.preventDefault()
    setEnviando(true)
    setErro('')
    try {
      await api('/entrar', { metodo: 'POST', corpo: { senha } })
      aoEntrar()
    } catch (err) {
      setErro(err instanceof ErroApi ? err.message : 'Não consegui entrar')
      setSenha('')
    } finally {
      setEnviando(false)
    }
  }

  return (
    <main className="entrar">
      <h1>Autoresposta</h1>
      <p>Comentou a palavra, recebe no direct.</p>
      <form onSubmit={enviar}>
        <label className="campo">
          <span>Senha</span>
          <input
            className="entrada" type="password" autoComplete="current-password" autoFocus required
            value={senha} onChange={(e) => setSenha(e.target.value)} aria-invalid={!!erro} aria-describedby="erro-senha"
          />
          {erro && <span className="erro" id="erro-senha" role="alert">{erro}</span>}
        </label>
        <button className="botao largo" disabled={enviando || !senha}>{enviando ? 'Entrando…' : 'Entrar'}</button>
      </form>
    </main>
  )
}
