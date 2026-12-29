# PROJECT5K • Karaoke Revival

Mission 001 is a LAN engineering prototype. A trusted computer hosts the controller and signaling service. Use the same debug APK on phone and Android TV or open the receiver in a compatible browser. No server-side microphone stream. Physical latency, live YouTube search and playback, TV WebView support and Cast compatibility remain unverified.

## Local setup

1. Use Node 22+ and run `npm ci`. A phone needs a trusted HTTPS origin. For desktop-only tests `npm start` binds to 127.0.0.1 without TLS. Use separate visible windows at http://127.0.0.1:3000/ and http://127.0.0.1:3000/?tv. Backgrounding either ends the session.
2. For LAN use, configure a trusted certificate with a SAN matching the server name or IP. Use a private network without guest isolation. Allow inbound TCP 3000 on that network and peer UDP between devices. Do not forward ports. Example with mkcert on a trusted development machine, replacing the IP and using a private directory outside the checkout for certificates.

```sh
mkcert -install
mkcert -cert-file ../lab.pem -key-file ../lab-key.pem 192.168.1.10
mkcert -CAROOT
```

Install only your own public rootCA.pem from that directory as a CA on test devices that need it. Never copy the CA private key. A trusted CA can authenticate other sites too. Remove it after testing. For TVs without user CA installation use a publicly trusted DNS name resolving to your LAN host. Never bypass certificate warnings.

3. Enable YouTube Data API v3 in your Google Cloud project. Restrict a server key to that API and the server's public egress IP. Set quota alerts. In Bash, from the project directory run

```sh
read -rsp 'YouTube API key (blank for audio tests) ' YOUTUBE_API_KEY
export YOUTUBE_API_KEY
CERT=../lab.pem KEY=../lab-key.pem npm start
```

4. Install the supplied APK with `adb install -r PROJECT5K-debug.apk` or transfer it to the test device and open the file. Only enable installation from a trusted source temporarily. Use an updated Android System WebView. Locally rebuilt debug keys differ, so uninstall the previous lab app before changing signers.
5. Enter the server hostname or IP alone. Choose Phone microphone on the S25. Choose TV receiver on the TV, optionally checking TV test video first. Alternatively visit https://192.168.1.10:3000/?tv&fixture in a compatible TV browser. Enter the matching phone and tv secrets from the server terminal. Keep them private. Restart the process to revoke both. The fixture uses a moving pattern and quiet clicks. Plain `?tv` is mic-only. For experimental player access see [YouTube review](docs/YOUTUBE_COMPLIANCE.md).
6. Start with low TV volume, keep the phone away from the speakers and follow [owner acceptance](docs/OWNER_ACCEPTANCE.md). To recover a disconnect, pair both again. A new microphone tap is required. Search also works with just the authenticated phone.

## Rebuild and tests

Use JDK 17 or 21, Android SDK platform 35, build-tools 35.0.0 and zip. Set ANDROID_HOME and run `bash android/build.sh` for android/build/project5k.apk. This small Java application uses SDK tools directly. Optional absolute paths TOOLS, PLATFORM and ECJ override build tools, android.jar and compiler JAR. The supplied build used ECJ 3.39 and Java 21. Keep the generated debug keystore private.

- `npm test` runs Node search and signaling tests.
- `python -m pip install playwright` then `python test/lab.py` with Chromium at /usr/bin/chromium or set CHROME. Free port 3000 first. Uses a synthetic capture file, mock search and IFrame API, real SDP with simulated connected state, and a real WebM fixture. Regenerate via `bash bench/fixture.sh` with FFmpeg.
- `npm run bench` and `PTIME=10 npm run bench` require a supported native wrtc dev package. See [measurements](docs/LATENCY_BENCHMARKS.md).

Read the [audit](docs/REPOSITORY_AUDIT.md), [architecture and Cast setup](docs/ARCHITECTURE.md) and [device matrix](docs/DEVICE_COMPATIBILITY.md).
