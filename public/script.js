'use strict'
const $ = id => document.getElementById(id)
const tv = new URLSearchParams(location.search).has('tv')
const role = tv ? 'tv':'phone'
$('role').textContent = role.toUpperCase()
$('code').placeholder = tv ? 'Receiver code':'Phone code'
$('pair').querySelector('button').textContent = tv ? 'Start receiver':'Connect TV'
$('settings').hidden = tv
$('tv').hidden = !tv
let ws, pc, sender, stream, context, volume, meter, probe, token, selected
const fixture = tv && new URLSearchParams(location.search).has('fixture')
if(fixture) {
  $('fixture').hidden = false
  $('fixture').src = '/check.webm'
  $('fixture').onplaying = ()=>playback('Fixture playing')
  $('fixture').onpause = ()=>playback('Fixture paused')
}
let started, pong, report = {}, generation = 0, player, video
const send = data => {
  if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify(data))
}
const command = (command,value) => send({command,value})
function stopMic() {
  generation++
  stream?.getTracks().forEach(t=>t.stop())
  stream = null
  sender?.replaceTrack(null).catch(()=>{})
  meter?.disconnect()
  meter = null
  $('level').value = 0
  $('notice').textContent = ''
  $('mic').className = ''
  $('mic').textContent = 'Enable microphone'
  $('processed').disabled = false
  command('gain',0)
}
function end(reason) {
  stopMic()
  if (ws) {
    ws.onclose = ws.onmessage = null
    ws.close()
    ws = null
  }
  pc?.close()
  pc = sender = null
  context?.close()
  context = volume = probe = null
  $('fixture').pause()
  player?.stopVideo?.()
  player?.destroy?.()
  player = null
  $('songTV').textContent = 'Sound check'
  $('videoState').textContent = 'No active session'
  video = null
  $('pair').hidden = false
  $('phone').hidden = true
  $('mic').disabled = true
  $('status').textContent = reason
}
$('stop').onclick = ()=>end('Session stopped')
window.addEventListener('pagehide',()=>end('Session closed'))
document.addEventListener('visibilitychange',()=>{
  if (document.hidden && ws) end('Backgrounded. Reconnect to resume.')
})
$('pair').onsubmit = async event=>{
  event.preventDefault()
  try {
    $('pair').hidden = true
    $('status').textContent = 'Connecting…'
    context = new AudioContext({latencyHint:'interactive'})
    await context.resume()
    token = $('code').value.trim()
    report = {role,device:navigator.userAgent, sampleRateHz:context.sampleRate,
      baseLatencyMs:context.baseLatency*1000, outputEstimateMs:context.outputLatency*1000,
      transport:'WebRTC DTLS-SRTP, host ICE', acousticMs:null}
    pong = Date.now()
    const socket = ws = new WebSocket(location.origin.replace(/^http/,'ws')+'/signal')
    socket.onopen = ()=>send({role,code:token})
    socket.onclose = e=>end(e.reason || 'Connection lost. Pair again.')
    let queue = Promise.resolve()
    socket.onmessage = e=>{
      queue = queue.then(()=>socket===ws && handle(JSON.parse(e.data))).catch(err=>{
        if(socket===ws) end(err.message)
      })
    }
  } catch(e) { end(e.message) }
}
async function handle(m) {
  if (m.pong) pong = Date.now()
  if (m.waiting) {
    $('status').textContent = 'Waiting for '+(tv?'phone':'TV')
    $('phone').hidden = tv
  }
  if (m.paired) {
    started = Date.now()
    $('status').textContent = 'Negotiating direct audio…'
    const peer = pc = new RTCPeerConnection({iceServers:[]})
    setTimeout(()=>{
      if(peer===pc && peer.connectionState!=='connected') end('No direct route. Check LAN isolation and UDP.')
    },15000)
    peer.onicecandidate = e=>{if(e.candidate && peer===pc) send({candidate:e.candidate})}
    peer.onconnectionstatechange = ()=>{
      if(peer!==pc) return
      const state = peer.connectionState
      if (['disconnected','failed','closed'].includes(state)) return end('Link lost. Pair again.')
      $('status').textContent = (tv?'Phone':'TV')+' • '+state
      $('mic').disabled = state!=='connected'
    }
    if (tv) {
      peer.ontrack = e=>{
        const remote = new MediaStream([e.track])
        // Chromium needs a playing element to drive remote Web Audio.
        probe = new Audio()
        probe.muted = true
        probe.srcObject = remote
        probe.play().catch(()=>{})
        volume = context.createGain()
        volume.gain.value = 0
        context.createMediaStreamSource(remote).connect(volume).connect(context.destination)
        report.receiverTrack = e.track.getSettings().sampleRate
      }
    } else {
      const transceiver = peer.addTransceiver('audio',{direction:'sendonly'})
      sender = transceiver.sender
      const codecs = RTCRtpSender.getCapabilities('audio').codecs
      const opus = codecs.filter(c=>c.mimeType.toLowerCase()==='audio/opus')
      if (opus.length) transceiver.setCodecPreferences?.(opus)
      await peer.setLocalDescription(await peer.createOffer())
      send({description:peer.localDescription})
      if(selected) command('select',selected)
    }
  }
  if (m.description) {
    await pc.setRemoteDescription(m.description)
    if(tv) {
      await pc.setLocalDescription(await pc.createAnswer())
      send({description:pc.localDescription})
    }
  }
  if (m.candidate) await pc.addIceCandidate(m.candidate)
  if(m.stats && !tv) report.receiver = m.stats
  if(!tv) return
  if(m.command==='gain' && volume) volume.gain.value = Math.max(0,Math.min(1,Number(m.value)))
  if(m.command==='fast') {
    const rx = pc.getReceivers()[0]
    if ('jitterBufferTarget' in rx) rx.jitterBufferTarget = m.value ? 0:null
    report.targetMs = rx.jitterBufferTarget ?? 'browser default'
  }
  if(fixture) {
    if(m.command==='play') $('fixture').play().catch(()=>playback('Press Play on TV'))
    if(m.command==='pause') $('fixture').pause()
    return
  }
  if(m.command==='select') selectVideo(m.value)
  if(m.command==='play' && !player) playback('Select a video on an embed-enabled receiver')
  if(m.command==='play') player?.playVideo?.()
  if(m.command==='pause') player?.pauseVideo?.()
}

$('mic').onclick = async ()=>{
  if (stream || $('mic').className) return stopMic()
  const attempt = ++generation
  $('notice').textContent = ''
  $('mic').className = 'live'
  $('mic').textContent = 'Cancel mic request'
  $('processed').disabled = true
  try {
    const fx = $('processed').checked
    const input = await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:fx,
      noiseSuppression:fx,autoGainControl:false,channelCount:1,sampleRate:48000,latency:0.005}})
    if(attempt!==generation || document.hidden) return input.getTracks().forEach(t=>t.stop())
    stream = input
    const track = input.getAudioTracks()[0]
    track.onended = stopMic
    const {deviceId,groupId,...settings} = track.getSettings()
    report.capture = {...settings,route:track.label}
    meter = context.createAnalyser()
    meter.fftSize = 512
    context.createMediaStreamSource(input).connect(meter)
    const samples = new Float32Array(meter.fftSize)
    function update(){
      if(attempt!==generation) return
      meter.getFloatTimeDomainData(samples)
      $('level').value = Math.sqrt(samples.reduce((sum,x)=>sum+x*x,0)/samples.length)
      requestAnimationFrame(update)
    }
    update()
    await sender.replaceTrack(track)
    if(attempt!==generation) return
    $('mic').textContent = 'LIVE • Tap to mute'
    $('gain').oninput()
    $('fast').onchange()
  } catch(e) {
    if(attempt===generation) {
      stopMic()
      $('notice').textContent = 'Microphone unavailable • '+e.message
    }
  }
}
$('gain').oninput = ()=>{
  $('volume').textContent = $('gain').value+'%'
  if(stream) command('gain',$('gain').value/100)
}
$('fast').onchange = ()=>command('fast',$('fast').checked)
$('click').onclick = ()=>{
  if(!stream) return $('notice').textContent = 'Enable the microphone before testing.'
  const buffer = context.createBuffer(1,128,context.sampleRate)
  buffer.getChannelData(0).fill(0.25,0,24)
  const source = context.createBufferSource()
  source.buffer = buffer
  source.connect(context.destination)
  source.start()
}
setInterval(async ()=>{
  if(!ws) return
  if(Date.now()-pong>4500) return end('Signaling timed out. Pair again.')
  send({ping:true})
  if(!pc) return
  const peer = pc
  const stats = await peer.getStats()
  if(peer!==pc) return
  report.seconds = Math.floor((Date.now()-started)/1000)
  for (const s of stats.values()) {
    if(s.type==='candidate-pair' && s.nominated) report.rttMs = s.currentRoundTripTime*1000
    if(s.type==='outbound-rtp') report.sent = s.packetsSent
    if(s.type==='inbound-rtp') Object.assign(report,{
      codec:stats.get(s.codecId)?.mimeType, packets:s.packetsReceived,lost:s.packetsLost,
      jitterMs:s.jitter*1000, meanBufferMs:1000*s.jitterBufferDelay/s.jitterBufferEmittedCount,
      concealmentEvents:s.concealmentEvents, concealedSamples:s.concealedSamples,
      meanDecodeMs:1000*s.totalDecodeTime/s.framesDecoded,level:s.audioLevel})
  }
  if(tv) send({stats:report})
  else if(pc.connectionState==='connected') $('status').textContent =
    'TV connected • RTT '+(report.rttMs?.toFixed(1)??'—')+' ms • '+(report.receiver?.playback||'Sound check')
  $('stats').textContent = JSON.stringify(report,null,2)
  $('export').href = 'data:application/json,'+encodeURIComponent($('stats').textContent)
},1000)

let next, term
$('search').onsubmit = e=>{
  e.preventDefault()
  term = $('query').value
  find()
}
$('more').onclick = ()=>find(next)
async function find(page='') {
  $('results').replaceChildren()
  $('more').hidden = true
  $('message').textContent = 'Searching YouTube…'
  $('search').querySelector('button').disabled = true
  try {
    const res = await fetch('/search?'+new URLSearchParams({q:term,page}),{headers:{Authorization:'Bearer '+token}})
    const data = await res.json()
    if(!res.ok) throw Error(data.error)
    $('message').textContent = data.items.length ? 'Choose a video':'No embeddable results.'
    for(const item of data.items) {
      const button = document.createElement('button')
      button.className = 'result'
      const img = new Image()
      img.src = item.thumbnail
      img.alt = ''
      const label = document.createElement('div')
      label.textContent = item.title
      const sub = document.createElement('small')
      sub.textContent = item.channel+' • '+item.duration
      label.append(sub)
      button.append(img,label)
      button.onclick = ()=>{
        selected = {id:item.id,title:item.title}
        $('song').textContent = item.title
        if(pc) command('select',selected)
        window.scrollTo(0,0)
      }
      $('results').append(button)
    }
    next = data.next
    $('more').hidden = !next
  } catch(e) { $('message').textContent = e.message }
  finally { $('search').querySelector('button').disabled = false }
}
$('play').onclick = ()=>command('play')
$('pause').onclick = ()=>command('pause')
function playback(text) {
  $('videoState').textContent = report.playback = text
}
function selectVideo(item) {
  if(!/^[\w-]{11}$/.test(item.id)) return
  $('songTV').textContent = item.title
  if(!new URLSearchParams(location.search).has('embed')) return playback('Embed disabled on receiver')
  video = item.id
  if(player) return player.cueVideoById?.(video)
  playback('Loading YouTube')
  window.onYouTubeIframeAPIReady = ()=>{
    if(!video) return
    player = new YT.Player('player',{videoId:video,playerVars:{origin:location.origin,controls:1},
      events:{
        onReady:()=>{if(video) player.cueVideoById(video)},
        onStateChange:e=>playback(({0:'Ended',1:'Playing',2:'Paused',3:'Buffering',5:'Ready'})[e.data]||'Waiting'),
        onAutoplayBlocked:()=>playback('Press Play on TV'),
        onError:e=>playback('YouTube error '+e.data)
      }})
  }
  if(window.YT?.Player) return window.onYouTubeIframeAPIReady()
  const script = document.createElement('script')
  script.src = 'https://www.youtube.com/iframe_api'
  script.onerror = ()=>playback('Player unavailable')
  document.head.append(script)
}
