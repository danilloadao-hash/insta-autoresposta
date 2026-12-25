import { DatabaseSync } from 'node:sqlite'

export type Banco = DatabaseSync

const ESQUEMA = `
CREATE TABLE IF NOT EXISTS regras (
  id INTEGER PRIMARY KEY,
  palavra TEXT NOT NULL,
  escopo_tipo TEXT NOT NULL CHECK (escopo_tipo IN ('todos','post')),
  post_id TEXT,
  mensagem TEXT NOT NULL,
  frases_publicas TEXT NOT NULL,          -- JSON string[]
  proxima_frase INTEGER NOT NULL DEFAULT 0,
  ligada INTEGER NOT NULL DEFAULT 1,
  ligada_em INTEGER NOT NULL,
  criada_em INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS comentarios (
  id TEXT PRIMARY KEY,                     -- idempotência: a Meta reenvia eventos
  recebido_em INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS pedidos (
  id INTEGER PRIMARY KEY,
  regra_id INTEGER NOT NULL REFERENCES regras(id),
  pessoa_id TEXT NOT NULL,
  pessoa_usuario TEXT NOT NULL,
  comentario_id TEXT NOT NULL,
  comentario_texto TEXT NOT NULL,
  comentado_em INTEGER NOT NULL,
  post_id TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('na_fila','enviado','falhou')),
  tentativas INTEGER NOT NULL DEFAULT 0,
  proxima_tentativa_em INTEGER,
  motivo TEXT,
  tipo_falha TEXT,                         -- 'pessoa' | 'token' | 'janela' | null (temporária esgotada)
  resposta_publica TEXT,                   -- texto publicado, ou null
  criado_em INTEGER NOT NULL,
  enviado_em INTEGER,
  UNIQUE (pessoa_id, regra_id)             -- ADR 0002
);
CREATE INDEX IF NOT EXISTS pedidos_fila ON pedidos (status, proxima_tentativa_em);
CREATE TABLE IF NOT EXISTS sem_envio (       -- Comentários que casaram mas não geraram envio
  id INTEGER PRIMARY KEY,
  regra_id INTEGER NOT NULL REFERENCES regras(id),
  pessoa_id TEXT NOT NULL,
  pessoa_usuario TEXT NOT NULL,
  comentario_texto TEXT NOT NULL,
  post_id TEXT NOT NULL,
  motivo TEXT NOT NULL,
  criado_em INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS contadores (      -- totais sem dados pessoais, sobrevivem à limpeza de 90 dias
  regra_id INTEGER NOT NULL REFERENCES regras(id),
  post_id TEXT NOT NULL,
  pedidos INTEGER NOT NULL DEFAULT 0,
  enviados INTEGER NOT NULL DEFAULT 0,
  falhas INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (regra_id, post_id)
);
CREATE TABLE IF NOT EXISTS estado (chave TEXT PRIMARY KEY, valor TEXT NOT NULL);
`

export function abrirBanco(caminho: string): Banco {
  const banco = new DatabaseSync(caminho)
  banco.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;')
  banco.exec(ESQUEMA)
  return banco
}

// ── tabela `estado`: chave → valor JSON, para pequenos estados do app ──
export function lerEstado<T>(banco: Banco, chave: string): T | null {
  const l = banco.prepare('SELECT valor FROM estado WHERE chave = ?').get(chave) as { valor: string } | undefined
  return l ? (JSON.parse(l.valor) as T) : null
}
export function gravarEstado(banco: Banco, chave: string, valor: unknown) {
  banco.prepare('INSERT INTO estado (chave, valor) VALUES (?, ?) ON CONFLICT (chave) DO UPDATE SET valor = excluded.valor')
    .run(chave, JSON.stringify(valor))
}
export function apagarEstado(banco: Banco, chave: string) {
  banco.prepare('DELETE FROM estado WHERE chave = ?').run(chave)
}
