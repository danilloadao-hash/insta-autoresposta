import { describe, expect, it } from 'vitest'
import { lerEventos, traduzirErroGraph } from '../server/graph.ts'

// formato documentado pela Meta para o campo "comments" (Instagram API com login do Instagram)
const payload = {
  object: 'instagram',
  entry: [{
    id: 'conta-1', time: 1_766_000_000,
    changes: [
      { field: 'comments', value: { from: { id: 'p1', username: 'maria' }, media: { id: 'post-1', media_product_type: 'REELS' }, id: 'c1', text: 'quero o fluxo' } },
      { field: 'comments', value: { from: { id: 'p2', username: 'joao' }, media: { id: 'post-1' }, id: 'c2', parent_id: 'c1', text: 'fluxo' } },
      { field: 'live_comments', value: { from: { id: 'p3', username: 'ana' }, media: { id: 'live' }, id: 'c3', text: 'fluxo' } },
    ],
  }],
}

describe('lerEventos', () => {
  it('converte comentários do webhook em eventos, com a hora do evento', () => {
    expect(lerEventos(payload)).toEqual([
      { id: 'c1', texto: 'quero o fluxo', autorId: 'p1', autorUsuario: 'maria', postId: 'post-1', paiId: null, criadoEm: 1_766_000_000_000 },
      { id: 'c2', texto: 'fluxo', autorId: 'p2', autorUsuario: 'joao', postId: 'post-1', paiId: 'c1', criadoEm: 1_766_000_000_000 },
    ])
  })
  it.each([null, {}, { object: 'page', entry: [] }, { object: 'instagram', entry: [{ changes: [{ field: 'comments', value: {} }] }] }])(
    'ignora payload estranho sem quebrar: %j',
    (p) => {
      expect(lerEventos(p)).toEqual([])
    },
  )
})

describe('traduzirErroGraph', () => {
  const erro = (code: number, extra: object = {}) => ({ error: { message: 'x', code, ...extra } })
  it('limite de chamadas é temporário', () => {
    expect(traduzirErroGraph(400, erro(4))).toMatchObject({ definitivo: false, message: 'A Meta limitou o número de envios; tentaremos de novo' })
  })
  it('token inválido é definitivo e diz o que fazer', () => {
    expect(traduzirErroGraph(400, erro(190))).toMatchObject({ definitivo: true, message: 'Token do Instagram inválido ou vencido; reconecte a conta no painel' })
  })
  it('pessoa indisponível é definitivo', () => {
    expect(traduzirErroGraph(400, erro(551))).toMatchObject({ definitivo: true, message: 'Esta pessoa não pode receber mensagens agora' })
  })
  it('erro 5xx é temporário', () => {
    expect(traduzirErroGraph(503, {})).toMatchObject({ definitivo: false, message: 'Instagram fora do ar; tentaremos de novo' })
  })
  it('outro erro 4xx é definitivo, com a mensagem original anexada para diagnóstico', () => {
    expect(traduzirErroGraph(400, { error: { message: 'Invalid parameter', code: 100 } })).toMatchObject({
      definitivo: true, message: 'O Instagram recusou o envio (Invalid parameter)',
    })
  })
})

describe('traduzirErroGraph: tipos especiais', () => {
  it('limite de chamadas vem marcado como "limite"', () => {
    expect(traduzirErroGraph(400, { error: { code: 613, message: 'x' } }).tipo).toBe('limite')
  })
  it('comentário já respondido vem marcado como "ja_respondido"', () => {
    const e = traduzirErroGraph(400, { error: { code: 10, message: 'This comment has already been replied to privately' } })
    expect(e).toMatchObject({ tipo: 'ja_respondido', definitivo: true })
  })
})
