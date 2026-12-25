// Meta falsa: registra chamadas; POST /modo?falha=token|ok troca o comportamento do envio no direct
import http from 'node:http'
let modo = 'ok'; const log = []
http.createServer((req, res) => {
  let corpo = ''; req.on('data', (c) => corpo += c); req.on('end', () => {
    const u = new URL(req.url, 'http://x'); log.push(`${req.method} ${u.pathname} ${corpo}`)
    const j = (s, o) => { res.writeHead(s, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(o)) }
    if (u.pathname === '/modo') { modo = u.searchParams.get('falha'); return j(200, { modo }) }
    if (u.pathname === '/log') return j(200, log)
    if (u.pathname.endsWith('/me')) return j(200, { user_id: '1789', username: 'conta.teste' })
    if (u.pathname.endsWith('/me/media')) return j(200, { data: [] })
    if (u.pathname.endsWith('/messages')) return modo === 'token' ? j(400, { error: { code: 190, message: 'Invalid OAuth access token' } }) : j(200, { message_id: 'm1' })
    if (u.pathname.endsWith('/replies')) return j(200, { id: 'r1' })
    j(404, {})
  })
}).listen(3392, '127.0.0.1', () => console.log('meta falsa 3392'))
