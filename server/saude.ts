import { apagarEstado, gravarEstado, lerEstado, type Banco } from './banco.ts'
import type { Alertas } from './meta.ts'
import { algumaLigada } from './regras.ts'
import { DIA } from '../shared/tempo.ts'

/** Vigia se a Meta continua mandando eventos ao webhook. */
export function criarSaude({ banco, alertas }: { banco: Banco; alertas: Alertas }) {
  function registrarEvento(agora: number) {
    gravarEstado(banco, 'ultimo_evento', agora)
    apagarEstado(banco, 'alerta_webhook')
  }

  const ultimoEvento = () => lerEstado<number>(banco, 'ultimo_evento')

  /** Avisa uma vez se, com Regra ligada, nenhum evento chegou em mais de 24 h. */
  async function verificar(agora: number) {
    const ultimo = ultimoEvento()
    if (ultimo === null || agora - ultimo <= DIA || !algumaLigada(banco) || lerEstado(banco, 'alerta_webhook')) return
    gravarEstado(banco, 'alerta_webhook', agora)
    await alertas.enviar('o webhook não recebe comentários há mais de 24 h. Confira a assinatura do app na Meta.').catch(() => {})
  }

  return { registrarEvento, ultimoEvento, verificar }
}
