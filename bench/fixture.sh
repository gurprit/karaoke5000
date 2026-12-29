#!/bin/bash
set -eu
cd "$(dirname "$0")/.."
ffmpeg -loglevel error -y -f lavfi -i 'testsrc2=size=480x270:rate=15:duration=6' \
  -f lavfi -i 'aevalsrc=0.08*lt(mod(t\,1)\,0.002):s=48000:d=6' \
  -c:v libvpx -b:v 180k -c:a libopus public/check.webm
