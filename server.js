const express = require('express')
const fs = require('node:fs')
const {randomBytes} = require('node:crypto')
const {WebSocketServer} = require('ws')
const {search} = require('./search')

function create(options = {}) {
  const app = express()
  const codes = {phone:randomBytes(9).toString('hex'), tv:randomBytes(9).toString('hex')}
  const peers = new Map()
  const server = options.tls ? require('https').createServer(options.tls, app) : require('http').createServer(app)
  app.use(express.static(__dirname + '/public', {maxAge:0}))
  let last = 0
  app.get('/search', async (req,res) => {
    if (req.headers.authorization !== 'Bearer ' + codes.phone) return res.sendStatus(401)
    if (Date.now()-last < 1000) return res.status(429).json({error:'Wait a second before searching again.'})
    last = Date.now()
    try {
      res.json(await search(req.query.q, req.query.page, process.env.YOUTUBE_API_KEY))
    } catch (e) {
      res.status(502).json({error:e.name === 'Error' ? e.message : 'YouTube unavailable. Try again.'})
    }
  })
  const sockets = new WebSocketServer({server,path:'/signal',maxPayload:32768,
    verifyClient:({origin,req}) => origin === (options.tls?'https://':'http://') + req.headers.host})
  sockets.on('connection', socket => {
    let role, other
    const timeout = setTimeout(()=>socket.terminate(),5000)
    socket.on('error',()=>socket.terminate())
    socket.on('message', raw => {
      try {
        const msg = JSON.parse(raw)
        if (!role) {
          if (!['phone','tv'].includes(msg.role) || codes[msg.role] !== msg.code || peers.has(msg.role))
            return socket.close(4003,'Check code or occupied role')
          clearTimeout(timeout)
          role = msg.role
          other = role === 'phone' ? 'tv':'phone'
          peers.set(role,socket)
          socket.send('{"waiting":true}')
          if (peers.has(other)) for (const peer of peers.values()) peer.send('{"paired":true}')
        } else if (msg.ping) socket.send('{"pong":true}')
        else if (peers.has(other) && (msg.description || msg.candidate || msg.command || msg.stats))
          peers.get(other).send(JSON.stringify(msg))
      } catch { socket.close(4000) }
    })
    socket.on('close',()=>{
      clearTimeout(timeout)
      if (role) {
        peers.delete(role)
        peers.get(other)?.close(4001,'Peer left')
      }
    })
  })
  return {server,codes}
}
module.exports = create
if (require.main === module) {
  const tls = process.env.CERT && {cert:fs.readFileSync(process.env.CERT),key:fs.readFileSync(process.env.KEY)}
  const {server,codes} = create({tls})
  server.listen(3000,tls?'0.0.0.0':'127.0.0.1',()=>console.log(tls?'HTTPS LAN :3000':'http://127.0.0.1:3000', codes))
}
