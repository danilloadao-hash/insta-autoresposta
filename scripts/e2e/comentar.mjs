// envia um comentário assinado ao webhook: node comentar.mjs <id> <usuario> <texto>
import { createHmac } from 'node:crypto'
const [id, usuario, texto] = process.argv.slice(2)
const corpo = JSON.stringify({ object: 'instagram', entry: [{ id: '1789', time: Math.floor(Date.now() / 1000), changes: [{ field: 'comments', value: { id, text: texto, from: { id: 'p-' + usuario, username: usuario }, media: { id: 'post-1' } } }] }] })
const r = await fetch('http://127.0.0.1:3391/webhook', { method: 'POST', body: corpo, headers: { 'Content-Type': 'application/json', 'X-Hub-Signature-256': 'sha256=' + createHmac('sha256', 'segredo-teste').update(corpo).digest('hex') } })
console.log('webhook', r.status)
