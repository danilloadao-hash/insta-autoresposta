import { createHmac, timingSafeEqual } from 'node:crypto'

/** Confere o cabeçalho X-Hub-Signature-256 ("sha256=<hex>") da Meta contra o corpo bruto da requisição. */
export function verificarAssinatura(corpo: Buffer, cabecalho: string | undefined, segredo: string): boolean {
  const m = /^sha256=([0-9a-f]{64})$/i.exec(cabecalho ?? '')
  if (!m) return false
  const esperado = createHmac('sha256', segredo).update(corpo).digest()
  return timingSafeEqual(esperado, Buffer.from(m[1], 'hex'))
}
