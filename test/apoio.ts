import { abrirBanco } from '../server/banco.ts'
import { criarAtendimento, type EventoComentario } from '../server/atendimento.ts'
import { ErroMeta, type Meta } from '../server/meta.ts'
import { criarRegra, type NovaRegra } from '../server/regras.ts'

export const CONTA = 'conta-1'
export const MIN = 60_000
export const DIA = 24 * 60 * MIN

/** Meta falsa: grava chamadas; falhas programadas por comentário. */
export class MetaFalsa implements Meta {
  privadas: { comentarioId: string; texto: string }[] = []
  publicas: { comentarioId: string; texto: string }[] = []
  renovacoes: string[] = []
  falhasPrivada: ErroMeta[] = []
  falhaPublica: ErroMeta | null = null
  falhaRenovacao: ErroMeta | null = null
  async respostaPrivada(comentarioId: string, texto: string) {
    const f = this.falhasPrivada.shift()
    if (f) throw f
    this.privadas.push({ comentarioId, texto })
  }
  async respostaPublica(comentarioId: string, texto: string) {
    if (this.falhaPublica) throw this.falhaPublica
    this.publicas.push({ comentarioId, texto })
  }
  async renovarToken(token: string) {
    if (this.falhaRenovacao) throw this.falhaRenovacao
    this.renovacoes.push(token)
    return { token: token + '-novo', validoPorSegundos: 60 * 24 * 3600 }
  }
}

export class AlertasFalsos {
  enviados: string[] = []
  async enviar(texto: string) {
    this.enviados.push(texto)
  }
}

export function cenario() {
  const banco = abrirBanco(':memory:')
  const meta = new MetaFalsa()
  const alertas = new AlertasFalsos()
  const atendimento = criarAtendimento({ banco, meta, alertas, contaId: () => CONTA })
  const regra = (o: Partial<NovaRegra> = {}, agora = 0) =>
    criarRegra(banco, {
      palavra: 'FLUXO',
      escopo: { tipo: 'todos' },
      mensagem: 'Aqui está o link',
      frasesPublicas: ['Te mandei no direct!'],
      ...o,
    }, agora)
  return { banco, meta, alertas, atendimento, regra }
}

let seq = 0
export const evento = (texto: string, o: Partial<EventoComentario> = {}): EventoComentario => ({
  id: 'c' + ++seq,
  texto,
  autorId: 'p1',
  autorUsuario: 'maria',
  postId: 'post-1',
  paiId: null,
  criadoEm: 1000,
  ...o,
})
