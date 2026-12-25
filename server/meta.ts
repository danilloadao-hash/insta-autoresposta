/** Seam com a API do Instagram. Adapter real: HTTP na Graph API; nos testes: MetaFalsa. */
export interface Meta {
  respostaPrivada(comentarioId: string, texto: string): Promise<void>
  respostaPublica(comentarioId: string, texto: string): Promise<void>
  renovarToken(token: string): Promise<{ token: string; validoPorSegundos: number }>
}

/** Erro já traduzido pelo adapter: motivo em português; definitivo = não adianta tentar de novo. */
export class ErroMeta extends Error {
  readonly definitivo: boolean
  constructor(motivo: string, definitivo: boolean) {
    super(motivo)
    this.definitivo = definitivo
  }
}

export interface Alertas {
  enviar(texto: string): Promise<void>
}

export const MOTIVO_GENERICO = 'Falha de comunicação com o Instagram'

/** Motivo em português de qualquer erro vindo da seam Meta. */
export const motivoDe = (e: unknown, padrao = MOTIVO_GENERICO) => (e instanceof ErroMeta ? e.message : padrao)
