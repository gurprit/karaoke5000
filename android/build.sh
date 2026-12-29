#!/bin/bash
set -eu
cd "$(dirname "$0")"
tools=${TOOLS:-${ANDROID_HOME:-}/build-tools/35.0.0}
jar=${PLATFORM:-${ANDROID_HOME:-}/platforms/android-35/android.jar}
mkdir -p build
tmp=$(mktemp -d)
"$tools/aapt2" compile --dir res -o "$tmp/res.zip"
"$tools/aapt2" link --manifest AndroidManifest.xml -I "$jar" -o "$tmp/app.apk" "$tmp/res.zip"
if [[ -n "${ECJ:-}" ]]; then
  java -jar "$ECJ" -8 -proc:none -classpath "$jar" -d "$tmp" Main.java Capture.java
else
  javac -source 8 -target 8 -classpath "$jar" -d "$tmp" Main.java Capture.java
fi
"$tools/d8" --min-api 28 --lib "$jar" --output "$tmp" "$tmp"/dev/project5k/lab/*.class
(cd "$tmp" && zip -q app.apk classes.dex)
"$tools/zipalign" -f 4 "$tmp/app.apk" "$tmp/aligned.apk"
if [[ ! -f build/debug.jks ]]; then
  keytool -genkeypair -keystore build/debug.jks -alias lab -storepass android -keypass android -keyalg RSA -validity 3650 -dname CN=Debug
fi
"$tools/apksigner" sign --ks build/debug.jks --ks-pass pass:android --out build/project5k.apk "$tmp/aligned.apk"
"$tools/apksigner" verify --verbose build/project5k.apk
