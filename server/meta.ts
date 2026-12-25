/** Seam com a API do Instagram. Adapter real: HTTP na Graph API; nos testes: MetaFalsa. */
export interface Meta {
  respostaPrivada(comentarioId: string, texto: string): Promise<void>
  respostaPublica(comentarioId: string, texto: string): Promise<void>
  renovarToken(token: string): Promise<{ token: string; validoPorSegundos: number }>
}

/**
 * Erro já traduzido pelo adapter: motivo em português; definitivo = não adianta tentar de novo.
 * tipo 'limite': a Meta limitou a conta (pausar a fila); 'ja_respondido': o Comentário já tem Resposta privada;
 * 'pessoa': a Pessoa não aceita mensagens (reenviar não resolve); 'token': credencial inválida (reconectar e reenviar).
 */
export type TipoErroMeta = 'limite' | 'ja_respondido' | 'pessoa' | 'token'

export class ErroMeta extends Error {
  readonly definitivo: boolean
  readonly tipo: TipoErroMeta | null
  constructor(motivo: string, definitivo: boolean, tipo: TipoErroMeta | null = null) {
    super(motivo)
    this.definitivo = definitivo
    this.tipo = tipo
  }
}

export interface Alertas {
  enviar(texto: string): Promise<void>
}

export const MOTIVO_GENERICO = 'Falha de comunicação com o Instagram'

/** Motivo em português de qualquer erro vindo da seam Meta. */
export const motivoDe = (e: unknown, padrao = MOTIVO_GENERICO) => (e instanceof ErroMeta ? e.message : padrao)
