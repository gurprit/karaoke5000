const test = require('node:test')
const assert = require('node:assert/strict')
const {once} = require('node:events')
const WS = require('ws')
const create = require('../server')

test('role isolation, SDP forwarding and disconnect', {timeout:5000}, async t=>{
  const {server,codes} = create()
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  const host = '127.0.0.1:'+server.address().port
  const sockets = []
  t.after(()=>{sockets.forEach(s=>s.terminate());server.close()})
  function connect(role,code) {
    const socket = new WS('ws://'+host+'/signal',{origin:'http://'+host})
    sockets.push(socket)
    socket.on('open',()=>socket.send(JSON.stringify({role,code})))
    return socket
  }
  const phone = connect('phone',codes.phone)
  await once(phone,'message')
  for(const [role,code] of [['tv',codes.phone],['phone',codes.phone],['bad','']]){
    assert.equal((await once(connect(role,code),'close'))[0],4003)
  }
  const tv = connect('tv',codes.tv)
  await once(phone,'message')
  const message = {description:{type:'offer',sdp:'fixture'}}
  const received = once(phone,'message')
  tv.send(JSON.stringify(message))
  assert.deepEqual(JSON.parse((await received)[0]),message)
  tv.close()
  assert.equal((await once(phone,'close'))[0],4001)
})
