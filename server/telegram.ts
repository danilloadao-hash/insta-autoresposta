import type { Alertas } from './meta.ts'

/** Adapter real da seam Alertas. Sem token/chat configurados, vira no-op (registra no log). */
export function criarTelegram(token: string, chatId: string): Alertas & { configurado: boolean } {
  return {
    configurado: !!(token && chatId),
    async enviar(texto) {
      if (!token || !chatId) {
        console.warn('[alerta sem Telegram configurado]', texto)
        return
      }
      const r = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chat_id: chatId, text: `Autoresposta Instagram: ${texto}` }),
        signal: AbortSignal.timeout(10_000),
      })
      if (!r.ok) throw new Error(`Telegram respondeu ${r.status}`)
    },
  }
}
