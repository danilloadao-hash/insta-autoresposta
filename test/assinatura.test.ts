import { describe, expect, it } from 'vitest'
import { verificarAssinatura } from '../server/assinatura.ts'

// valor de referência calculado com: printf '%s' "$CORPO" | openssl dgst -sha256 -hmac segredo-teste
const CORPO = '{"object":"instagram"}'
const SEGREDO = 'segredo-teste'
const VALIDA = 'sha256=ae41397c30da5e0a83c57494fc57a2c486c5bcbe5d19e0f89ef81b9368cd6670'

describe('verificarAssinatura', () => {
  it('aceita a assinatura correta da Meta', () => {
    expect(verificarAssinatura(Buffer.from(CORPO), VALIDA, SEGREDO)).toBe(true)
  })
  it('recusa corpo alterado', () => {
    expect(verificarAssinatura(Buffer.from(CORPO + ' '), VALIDA, SEGREDO)).toBe(false)
  })
  it('recusa segredo diferente', () => {
    expect(verificarAssinatura(Buffer.from(CORPO), VALIDA, 'outro')).toBe(false)
  })
  it.each([undefined, '', 'sha256=', 'sha1=abc', 'ae41397c30da5e0a83c57494fc57a2c486c5bcbe5d19e0f89ef81b9368cd6670', 'sha256=zz'])(
    'recusa cabeçalho ausente ou malformado: %s',
    (cab) => {
      expect(verificarAssinatura(Buffer.from(CORPO), cab, SEGREDO)).toBe(false)
    },
  )
})
