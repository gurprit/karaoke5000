"""Run against a fresh local Node process. Never request a physical microphone."""
import json, os, re, subprocess, tempfile, wave, struct
from playwright.sync_api import sync_playwright

with tempfile.TemporaryDirectory() as directory, sync_playwright() as p:
    source = directory+'/pulses.wav'
    with wave.open(source,'wb') as f:
        f.setparams((1,2,48000,0,'NONE',''))
        f.writeframes((struct.pack('<hh',6000,-6000)*48+bytes(4608))*100)
    proc = subprocess.Popen(['node','server.js'], stdout=subprocess.PIPE, text=True, env={'PATH':os.environ['PATH']})
    try:
        line = proc.stdout.readline()
        codes = re.findall("[0-9a-f]{18}",line)
        url = 'http://127.0.0.1:3000/'
        browser = p.chromium.launch(executable_path=os.environ.get('CHROME','/usr/bin/chromium'),
          args=['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--use-file-for-fake-audio-capture='+source])
        phone, tv = browser.new_page(), browser.new_page()
        errors = []
        for page in [phone,tv]:
            page.on('pageerror',lambda e:errors.append(str(e)))
            page.set_default_timeout(8000)
        tv.add_init_script("""window.YT={Player:class {
          constructor(id,o){this.o=o;setTimeout(o.events.onReady,1)}
          cueVideoById(){this.o.events.onStateChange({data:5})}
          playVideo(){this.o.events.onStateChange({data:1})}
          pauseVideo(){this.o.events.onStateChange({data:2})}
          stopVideo(){this.o.events.onStateChange({data:0})}
        }}""")
        # Exercise actual offer/answer but simulate ICE success in managed browsers.
        for page in [phone,tv]:
            page.add_init_script("""const proto=RTCPeerConnection.prototype;
              const setRemote=proto.setRemoteDescription;
              proto.setRemoteDescription=async function(d){
                await setRemote.call(this,d);
                Object.defineProperty(this,'connectionState',{value:'connected'});
                this.dispatchEvent(new Event('connectionstatechange'))
              }""")
        phone.goto(url)
        tv.goto(url+'?tv&embed')
        def join(page,code):
            page.fill('#code',code)
            page.click('#pair button')
        join(phone,'wrong')
        phone.wait_for_function("document.querySelector('#status').textContent.includes('Check code')")
        assert phone.request.get(url+'search?q=test').status == 401
        join(phone,codes[0])
        join(tv,codes[1])
        phone.wait_for_function("!mic.disabled")
        phone.route('**/search?*',lambda route:route.fulfill(json={'items':[dict(id='aaaaaaaaaaa',title='Fixture',channel='Lab',duration='2s',thumbnail='data:,')]}))
        phone.fill('#query','fixture')
        phone.click('#search button')
        phone.click('.result')
        tv.wait_for_function("report.playback==='Ready'")
        for action,state in [('play','Playing'),('pause','Paused')]:
            phone.click('#'+action)
            tv.wait_for_function("report.playback==='"+state+"'")
        phone.evaluate("""window.capture=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
          navigator.mediaDevices.getUserMedia=()=>Promise.reject(new Error('denied'));void 0""")
        phone.click('#mic')
        phone.wait_for_function("notice.textContent.includes('denied')")
        phone.evaluate("()=>{navigator.mediaDevices.getUserMedia=window.capture}")
        phone.click("summary")
        for i in range(2):
            if i:
                phone.evaluate("processed.checked=true;fast.checked=false")
            phone.click('#mic')
            phone.wait_for_function("sender.track && sender.track.readyState==='live'")
            tv.wait_for_function("volume.gain.value>0")
            phone.wait_for_function("level.value>0")
            phone.wait_for_timeout(1100)
            assert phone.evaluate("!!report.receiver")
            phone.click('#click')
            phone.click('#mic')
            phone.wait_for_function('!stream && !sender.track')
            tv.wait_for_function('volume.gain.value===0')
        phone.click('#mic')
        phone.wait_for_function('!!sender.track')
        tv.evaluate('ws.close()')
        phone.wait_for_function('!stream && !pc')
        tv.goto(url+'?tv&fixture')
        join(tv,codes[1])
        join(phone,codes[0])
        phone.wait_for_function('!mic.disabled')
        assert phone.evaluate('!stream && !sender.track')
        phone.click('#play')
        tv.wait_for_function("fixture && document.querySelector('video').currentTime>0")
        phone.click('#pause')
        tv.wait_for_function("document.querySelector('video').paused")
        phone.click('#stop')
        tv.wait_for_function('!pc')
        assert not errors, errors
        print('PASS')
    finally:
        proc.terminate()
        proc.wait()
