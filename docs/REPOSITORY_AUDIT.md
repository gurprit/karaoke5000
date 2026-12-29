# Baseline 83caea3

No AGENTS.md found. README only names karaoke5000. Node, Express 4 and plain browser JavaScript serve one button. No Android manifest, build, YouTube API, search, player or receiver implementation exists here.

Running the package entry point reproduced HTTP 200 on WebSocket upgrade and 404 on /audio-stream. public/server.js contains a second unused server broadcasting unauthenticated signaling to everyone (including binary delivery of text). Both localhost URLs refer to each client's own machine. The old Cast sender requests the default media receiver with a nonexistent WAV URL. The microphone offer never reaches a working answering peer. handleOffer is missing. The two paths never join. No measured delay can be attributed to this code. A buffered media loader, default capture processing and TV DSP would all threaten monitoring latency.

Keep Express static delivery, ws, browser capture and peer connection approach. Replace the sender and both server paths. Remove unused node-static and tracked dependencies, refresh Express and ws. Eliminate public STUN, insecure remote signaling, unrestricted fanout and capture without cleanup. No previously working Cast audio path found to preserve.
