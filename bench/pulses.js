const {RTCPeerConnection,nonstandard:{RTCAudioSource,RTCAudioSink}} = require('@roamhq/wrtc')
const assert = require('node:assert/strict')
const {setTimeout:wait} = require('node:timers/promises')

async function measure(){
  const a = new RTCPeerConnection({iceServers:[]})
  const b = new RTCPeerConnection({iceServers:[]})
  const source = new RTCAudioSource()
  const track = source.createTrack()
  const sender = a.addTransceiver('audio',{direction:'sendonly'}).sender
  let sink, timer, sent = null
  const delays = []
  const cleanup = ()=>{clearInterval(timer); sink?.stop(); track.stop(); a.close(); b.close()}
  for(const [from,to] of [[a,b],[b,a]]) {
    from.onicecandidate = async ({candidate})=>{
      if(!candidate || !candidate.candidate.includes(' typ host ')) return
      while(!to.remoteDescription) await wait(2)
      await to.addIceCandidate(candidate)
    }
  }
  b.ontrack = ({track})=>{
    sink = new RTCAudioSink(track)
    sink.ondata = ({samples})=>{
      if(sent && samples.some(x=>Math.abs(x)>500)){
        delays.push(performance.now()-sent)
        sent = null
      }
    }
  }
  await a.setLocalDescription(await a.createOffer())
  await b.setRemoteDescription(a.localDescription)
  const answer = await b.createAnswer()
  if (process.env.PTIME === "10") answer.sdp = answer.sdp.replace("a=recvonly", "a=ptime:10\r\na=recvonly")
  await b.setLocalDescription(answer)
  await a.setRemoteDescription(b.localDescription)
  for(let i=0;i<100 && a.connectionState!=='connected';i++) await wait(50)
  assert.equal(a.connectionState,'connected')
  await sender.replaceTrack(track)
  const samples = new Int16Array(480)
  let n = 0
  timer = setInterval(()=>{
    samples.fill(0)
    if(++n%50===0 && n<=1000) {
      assert.equal(sent,null,'pulse missed within 500 ms')
      samples.fill(14000,0,24)
      sent = performance.now()
    }
    source.onData({samples,sampleRate:48000,bitsPerSample:16,channelCount:1,numberOfFrames:480})
  },10)
  while(n<1050) await wait(50)
  clearInterval(timer)
  await sender.replaceTrack(null)
  delays.sort((x,y)=>x-y)
  const stats = [...(await b.getStats()).values()]
  const rx = stats.find(s=>s.type==='inbound-rtp')
  console.log({count:delays.length, median:(delays[9]+delays[10])/2,p95:delays[18],
    codec:stats.find(s=>s.id===rx.codecId)?.mimeType,jitter:rx.jitter,lost:rx.packetsLost,
    received:rx.packetsReceived,concealments:rx.concealmentEvents,buffer:rx.jitterBufferDelay/rx.jitterBufferEmittedCount})
  assert.equal(delays.length,20)
  cleanup()
}
measure().then(()=>process.exit(0),err=>{console.error(err);process.exit(1)})
