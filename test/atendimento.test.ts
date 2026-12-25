import { describe, expect, it } from 'vitest'
import { cenario, DIA, evento, MIN } from './apoio.ts'
import { ErroMeta } from '../server/meta.ts'

describe('atendimento: caminho feliz', () => {
  it('comentário com a Palavra-chave vira Pedido e a fila envia direct e resposta pública', async () => {
    const { atendimento, meta, regra } = cenario()
    regra()
    const e = evento('quero o fluxo')
    expect(atendimento.receber(e, 2000)).toEqual({ resultado: 'pedido' })
    await atendimento.processarFila(2000)
    expect(meta.privadas).toEqual([{ comentarioId: e.id, texto: 'Aqui está o link' }])
    expect(meta.publicas).toEqual([{ comentarioId: e.id, texto: 'Te mandei no direct!' }])
    expect(atendimento.pedidos()[0]).toMatchObject({ pessoaUsuario: 'maria', status: 'enviado' })
  })

  it('comentário que não casa não gera nada', async () => {
    const { atendimento, meta, regra } = cenario()
    regra()
    expect(atendimento.receber(evento('lindo vídeo'), 2000)).toEqual({ resultado: 'ignorado' })
    await atendimento.processarFila(2000)
    expect(meta.privadas).toEqual([])
    expect(atendimento.pedidos()).toEqual([])
  })
})

describe('atendimento: uma vez só (ADR 0002)', () => {
  it('o mesmo evento reenviado pela Meta é ignorado e não envia duas vezes', async () => {
    const { atendimento, meta, regra } = cenario()
    regra()
    const e = evento('fluxo')
    atendimento.receber(e, 2000)
    expect(atendimento.receber(e, 2001)).toEqual({ resultado: 'duplicado' })
    await atendimento.processarFila(3000)
    expect(meta.privadas).toHaveLength(1)
  })

  it('a mesma Pessoa comentando de novo não recebe outra vez, e o motivo fica registrado', async () => {
    const { atendimento, meta, regra } = cenario()
    regra()
    atendimento.receber(evento('fluxo'), 2000)
    expect(atendimento.receber(evento('FLUXO de novo'), 2500)).toEqual({
      resultado: 'sem_envio', motivo: 'Já recebeu por esta Regra',
    })
    await atendimento.processarFila(3000)
    expect(meta.privadas).toHaveLength(1)
    expect(atendimento.semEnvio()).toMatchObject([
      { pessoaUsuario: 'maria', comentarioTexto: 'FLUXO de novo', motivo: 'Já recebeu por esta Regra' },
    ])
  })

  it('a mesma Pessoa recebe de Regras diferentes', async () => {
    const { atendimento, meta, regra } = cenario()
    regra()
    regra({ palavra: 'guia', mensagem: 'O guia' })
    atendimento.receber(evento('fluxo'), 2000)
    expect(atendimento.receber(evento('guia'), 2000)).toEqual({ resultado: 'pedido' })
    await atendimento.processarFila(3000)
    expect(meta.privadas.map((p) => p.texto)).toEqual(['Aqui está o link', 'O guia'])
  })
})

describe('atendimento: Resposta pública', () => {
  it('as frases públicas se alternam em rodízio', async () => {
    const { atendimento, meta, regra } = cenario()
    regra({ frasesPublicas: ['A', 'B'] })
    for (const autorId of ['p1', 'p2', 'p3']) atendimento.receber(evento('fluxo', { autorId }), 2000)
    await atendimento.processarFila(3000)
    expect(meta.publicas.map((p) => p.texto)).toEqual(['A', 'B', 'A'])
  })
})

describe('atendimento: falhas e novas tentativas (ADR 0006)', () => {
  const temporario = () => new ErroMeta('Instagram fora do ar', false)

  it('erro temporário: tenta de novo 1, 5 e 30 min depois; na quarta falha marca "falhou"', async () => {
    const { atendimento, meta, regra } = cenario()
    regra()
    meta.falhasPrivada = [temporario(), temporario(), temporario(), temporario()]
    atendimento.receber(evento('fluxo'), 0)
    await atendimento.processarFila(0)
    expect(atendimento.pedidos()[0]).toMatchObject({ status: 'na_fila', tentativas: 1 })
    await atendimento.processarFila(MIN - 1) // ainda não venceu
    expect(atendimento.pedidos()[0]).toMatchObject({ tentativas: 1 })
    await atendimento.processarFila(MIN)
    await atendimento.processarFila(MIN + 5 * MIN)
    expect(atendimento.pedidos()[0]).toMatchObject({ status: 'na_fila', tentativas: 3 })
    await atendimento.processarFila(MIN + 5 * MIN + 30 * MIN)
    expect(atendimento.pedidos()[0]).toMatchObject({ status: 'falhou', tentativas: 4, motivo: 'Instagram fora do ar' })
  })

  it('erro temporário seguido de sucesso termina enviado', async () => {
    const { atendimento, meta, regra } = cenario()
    regra()
    meta.falhasPrivada = [temporario()]
    atendimento.receber(evento('fluxo'), 0)
    await atendimento.processarFila(0)
    await atendimento.processarFila(MIN)
    expect(atendimento.pedidos()[0]).toMatchObject({ status: 'enviado', tentativas: 2 })
    expect(meta.privadas).toHaveLength(1)
  })

  it('erro definitivo marca "falhou" na hora, sem novas tentativas', async () => {
    const { atendimento, meta, regra } = cenario()
    regra()
    meta.falhasPrivada = [new ErroMeta('A pessoa bloqueou mensagens', true)]
    atendimento.receber(evento('fluxo'), 0)
    await atendimento.processarFila(0)
    expect(atendimento.pedidos()[0]).toMatchObject({ status: 'falhou', tentativas: 1, motivo: 'A pessoa bloqueou mensagens' })
  })

  it('erro inesperado (não traduzido) conta como temporário, com motivo genérico em português', async () => {
    const { atendimento, meta, regra } = cenario()
    regra()
    meta.falhasPrivada = [new Error('ECONNRESET') as ErroMeta]
    atendimento.receber(evento('fluxo'), 0)
    await atendimento.processarFila(0)
    expect(atendimento.pedidos()[0]).toMatchObject({ status: 'na_fila', motivo: 'Falha de comunicação com o Instagram' })
  })

  it('comentário com mais de 7 dias falha sem chamar a Meta', async () => {
    const { atendimento, meta, regra } = cenario()
    regra()
    atendimento.receber(evento('fluxo', { criadoEm: 0 }), 0)
    await atendimento.processarFila(7 * DIA + 1)
    expect(meta.privadas).toEqual([])
    expect(atendimento.pedidos()[0]).toMatchObject({
      status: 'falhou',
      motivo: 'Comentário com mais de 7 dias; a Meta não deixa mais responder no direct',
    })
  })

  it('falha só na Resposta pública não derruba o Pedido', async () => {
    const { atendimento, meta, regra } = cenario()
    regra()
    meta.falhaPublica = new ErroMeta('Comentário apagado', true)
    atendimento.receber(evento('fluxo'), 0)
    await atendimento.processarFila(0)
    expect(atendimento.pedidos()[0]).toMatchObject({ status: 'enviado' })
    expect(meta.privadas).toHaveLength(1)
  })
})

describe('atendimento: Alerta e Reenvio', () => {
  const definitivo = () => new ErroMeta('A pessoa bloqueou mensagens', true)

  it('várias falhas na mesma hora geram um aviso só', async () => {
    const { atendimento, meta, alertas, regra } = cenario()
    regra()
    meta.falhasPrivada = [definitivo(), definitivo()]
    atendimento.receber(evento('fluxo', { autorId: 'p1' }), 0)
    await atendimento.processarFila(0)
    atendimento.receber(evento('fluxo', { autorId: 'p2' }), 10 * MIN)
    await atendimento.processarFila(10 * MIN)
    expect(alertas.enviados).toEqual(['1 envio falhou. Abra o painel para ver o motivo e reenviar.'])
  })

  it('falha nova depois de 1 h avisa de novo, mesmo com falha antiga pendente', async () => {
    const { atendimento, meta, alertas, regra } = cenario()
    regra()
    meta.falhasPrivada = [definitivo(), definitivo(), definitivo()]
    atendimento.receber(evento('fluxo', { autorId: 'p1' }), 0)
    await atendimento.processarFila(0)
    atendimento.receber(evento('fluxo', { autorId: 'p2' }), 10 * MIN)
    await atendimento.processarFila(10 * MIN)
    atendimento.receber(evento('fluxo', { autorId: 'p3' }), 70 * MIN)
    await atendimento.processarFila(70 * MIN)
    expect(alertas.enviados).toEqual([
      '1 envio falhou. Abra o painel para ver o motivo e reenviar.',
      '2 envios falharam. Abra o painel para ver o motivo e reenviar.',
    ])
  })

  it('reenviar volta o Pedido para a fila e ele é enviado', async () => {
    const { atendimento, meta, regra } = cenario()
    regra()
    meta.falhasPrivada = [definitivo()]
    atendimento.receber(evento('fluxo', { autorId: 'p1' }), 0)
    await atendimento.processarFila(0)
    const id = atendimento.pedidos()[0].id
    expect(atendimento.reenviar(id, 10)).toBe(true)
    await atendimento.processarFila(10)
    expect(atendimento.pedidos()[0]).toMatchObject({ status: 'enviado', motivo: null })
  })

  it('falha fora da janela de 7 dias não pode ser reenviada', async () => {
    const { atendimento, regra } = cenario()
    regra()
    atendimento.receber(evento('fluxo', { criadoEm: 0 }), 0)
    await atendimento.processarFila(7 * DIA + 1)
    const id = atendimento.pedidos()[0].id
    expect(atendimento.podeReenviar(id, 7 * DIA + 2)).toBe(false)
    expect(atendimento.reenviar(id, 7 * DIA + 2)).toBe(false)
    expect(atendimento.reenviarFalhas(7 * DIA + 2)).toBe(0)
  })

  it('só reenvia Pedido que falhou', async () => {
    const { atendimento, regra } = cenario()
    regra()
    atendimento.receber(evento('fluxo'), 0)
    await atendimento.processarFila(0)
    expect(atendimento.reenviar(atendimento.pedidos()[0].id, 10)).toBe(false)
    expect(atendimento.reenviar(9999, 10)).toBe(false)
  })

  it('reenviarFalhas devolve todas as falhas à fila e diz quantas', async () => {
    const { atendimento, meta, regra } = cenario()
    regra()
    meta.falhasPrivada = [definitivo(), definitivo()]
    for (const autorId of ['p1', 'p2', 'p3']) atendimento.receber(evento('fluxo', { autorId }), 0)
    await atendimento.processarFila(0)
    expect(atendimento.reenviarFalhas(10)).toBe(2)
    await atendimento.processarFila(10)
    expect(atendimento.pedidos().every((p) => p.status === 'enviado')).toBe(true)
  })
})

describe('atendimento: concorrência', () => {
  it('duas rodadas simultâneas da fila não enviam o mesmo Pedido duas vezes', async () => {
    const { atendimento, meta, regra } = cenario()
    regra()
    atendimento.receber(evento('fluxo'), 0)
    await Promise.all([atendimento.processarFila(0), atendimento.processarFila(0)])
    expect(meta.privadas).toHaveLength(1)
  })
})

describe('atendimento: robustez', () => {
  it('erro inesperado num Pedido não derruba a rodada nem os demais', async () => {
    const { atendimento, meta, regra } = cenario()
    regra()
    atendimento.receber(evento('fluxo', { autorId: 'p1' }), 0)
    atendimento.receber(evento('fluxo', { autorId: 'p2' }), 0)
    let primeira = true
    const original = meta.respostaPrivada.bind(meta)
    meta.respostaPrivada = async (c, t) => {
      if (primeira) { primeira = false; throw new TypeError('quebrou') }
      return original(c, t)
    }
    await expect(atendimento.processarFila(0)).resolves.toBeUndefined()
    expect(meta.privadas).toHaveLength(1)
  })

  it('se gravar o Pedido falhar, o Comentário não fica marcado como já recebido', () => {
    const { atendimento, banco, regra } = cenario()
    regra()
    banco.exec(`CREATE TRIGGER quebra BEFORE INSERT ON pedidos BEGIN SELECT RAISE(ABORT, 'disco cheio'); END`)
    const e = evento('fluxo')
    expect(() => atendimento.receber(e, 0)).toThrow()
    banco.exec('DROP TRIGGER quebra')
    expect(atendimento.receber(e, 1)).toEqual({ resultado: 'pedido' })
  })

  it('"já respondido" na nova tentativa conta como entregue (a 1ª chamada chegou, mas deu timeout)', async () => {
    const { atendimento, meta, alertas, regra } = cenario()
    regra()
    meta.falhasPrivada = [new ErroMeta('Instagram fora do ar', false), new ErroMeta('Comentário já respondido', true, 'ja_respondido')]
    atendimento.receber(evento('fluxo'), 0)
    await atendimento.processarFila(0)
    await atendimento.processarFila(MIN)
    expect(atendimento.pedidos()[0]).toMatchObject({ status: 'enviado' })
    expect(alertas.enviados).toEqual([])
  })

  it('limite da Meta pausa a fila por 1 h sem gastar tentativas', async () => {
    const { atendimento, meta, regra } = cenario()
    regra()
    for (const autorId of ['p1', 'p2', 'p3']) atendimento.receber(evento('fluxo', { autorId }), 0)
    meta.falhasPrivada = [new ErroMeta('A Meta limitou o número de envios; tentaremos de novo', false, 'limite')]
    await atendimento.processarFila(0)
    expect(meta.privadas).toHaveLength(0) // parou no primeiro limite
    expect(atendimento.pedidos().map((p) => [p.status, p.tentativas])).toEqual([['na_fila', 0], ['na_fila', 0], ['na_fila', 0]])
    await atendimento.processarFila(59 * MIN)
    expect(meta.privadas).toHaveLength(0)
    await atendimento.processarFila(60 * MIN)
    expect(meta.privadas).toHaveLength(3)
  })
})

describe('atendimento: o que fazer com cada falha', () => {
  it('falha permanente da pessoa não pode ser reenviada e diz por quê', async () => {
    const { atendimento, meta, regra } = cenario()
    regra()
    meta.falhasPrivada = [new ErroMeta('Esta pessoa não pode receber mensagens agora', true, 'pessoa')]
    atendimento.receber(evento('fluxo'), 0)
    await atendimento.processarFila(0)
    const id = atendimento.pedidos()[0].id
    expect(atendimento.podeReenviar(id, 10)).toBe(false)
    expect(atendimento.reenviarFalhas(10)).toBe(0)
    expect(atendimento.orientacao(id, 10)).toEqual({
      texto: 'Reenviar não resolve: a pessoa bloqueou mensagens ou restringiu quem pode falar com ela.', irPara: null,
    })
  })

  it('falha de token pode ser reenviada depois de reconectar, e aponta para a Conta', async () => {
    const { atendimento, meta, regra } = cenario()
    regra()
    meta.falhasPrivada = [new ErroMeta('Token do Instagram inválido ou vencido', true, 'token')]
    atendimento.receber(evento('fluxo', { criadoEm: 0 }), 0)
    await atendimento.processarFila(0)
    const id = atendimento.pedidos()[0].id
    expect(atendimento.podeReenviar(id, 10)).toBe(true)
    expect(atendimento.orientacao(id, 10)).toEqual({
      texto: 'Reconecte a conta e depois reenvie. Dá para reenviar até 7 de jan.', irPara: 'conta',
    })
  })

  it('falha temporária esgotada diz até quando dá para reenviar', async () => {
    const { atendimento, meta, regra } = cenario()
    regra()
    meta.falhasPrivada = [new ErroMeta('x', false), new ErroMeta('x', false), new ErroMeta('x', false), new ErroMeta('Instagram fora do ar', false)]
    atendimento.receber(evento('fluxo', { criadoEm: 0 }), 0)
    for (const t of [0, MIN, 6 * MIN, 36 * MIN]) await atendimento.processarFila(t)
    expect(atendimento.orientacao(atendimento.pedidos()[0].id, 40 * MIN)).toEqual({ texto: 'Dá para reenviar até 7 de jan.', irPara: null })
  })

  it('fora da janela, explica que a Meta não deixa mais', async () => {
    const { atendimento, regra } = cenario()
    regra()
    atendimento.receber(evento('fluxo', { criadoEm: 0 }), 0)
    await atendimento.processarFila(7 * DIA + 1)
    expect(atendimento.orientacao(atendimento.pedidos()[0].id, 7 * DIA + 2)).toEqual({
      texto: 'Passaram os 7 dias em que a Meta permite responder no direct. Não há como reenviar.', irPara: null,
    })
  })
})
