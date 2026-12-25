# Fila de envio numa tabela do SQLite, processada no próprio servidor

Status: Aceita · Tipo: Reversível

O webhook só valida, grava o evento e responde 200 na hora (a Meta reenvia eventos lentos ou com erro). Um laço no mesmo processo lê a fila, envia Resposta privada e Resposta pública, e tenta de novo até 3 vezes com espera crescente (1 min, 5 min, 30 min) antes de marcar "falhou". A idempotência vem de chave única no ID do Comentário e de chave única (Pessoa, Regra) no Pedido. Rejeitados: Redis/BullMQ (mais um serviço para operar, sem ganho nesse volume) e processar dentro da requisição do webhook (risco de timeout e de evento duplicado). Como a fila fica no disco, sobrevive a reinício.
