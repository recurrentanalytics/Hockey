#!/usr/bin/env bash
# Builds the Android app (APK) of the game.
#   ANDROID_HOME   Android SDK with platforms;android-35 and build-tools;35.0.0
#   BONI_KEYSTORE / BONI_KEYSTORE_PASS   the club's release keystore (outside the repository; without it: debug-signed, see below)
# Output: android/app/build/outputs/apk/release/app-release.apk
set -euo pipefail
cd "$(dirname "$0")/../.."
ROOT=$PWD
WWW=android/app/src/main/assets/www
CESIUM_VERSION=1.147.0

rm -rf "$WWW"; mkdir -p "$WWW"
# everything the web version serves: all three pages, code, styles, sound, every asset folder
# (pixel art, fonts, voice, 3D place, world art, icons) and the place's geodata, so the bundled copy works offline like the live site
cp welt.html welt-cesium.html welt-three.html index.html test.html manifest.webmanifest manifest-test.webmanifest "$WWW/"
cp -r css src audio assets locations vendor "$WWW/" # vendor: Three.js and the tiles library for welt.html

# CesiumJS inside the app, so only the Google 3D tiles need the network
if [ ! -f android/.cesium/node_modules/cesium/Build/Cesium/Cesium.js ]; then
  mkdir -p android/.cesium && (cd android/.cesium && echo '{"name":"boni-cesium","private":true}' > package.json && npm i "cesium@$CESIUM_VERSION" --silent)
fi
mkdir -p "$WWW/vendor/cesium"
for d in Cesium.js Workers ThirdParty Assets Widgets; do cp -r "android/.cesium/node_modules/cesium/Build/Cesium/$d" "$WWW/vendor/cesium/"; done

echo "sdk.dir=${ANDROID_HOME:?set ANDROID_HOME}" > android/local.properties
# check: every file the pages and modules reference must be in the bundle
missing=0
for f in $(grep -rhoE "(assets|audio|src|css)/[A-Za-z0-9_./-]+\.(png|jpg|json|mp3|woff2|css|js|glb)" "$WWW"/*.html "$WWW/src" "$WWW/assets/fonts/fonts.css" | sort -u); do
  [ -f "$WWW/$f" ] || { echo "fehlt in der App: $f"; missing=1; }
done
[ $missing = 0 ] || exit 1

(cd android && gradle --quiet assembleRelease)
ls -la android/app/build/outputs/apk/release/

# Signature check (docs/AUSLIEFERUNG.md): an update installs over the app on a device only when it is signed with
# the same key. Without BONI_KEYSTORE the build is signed with this machine's debug key: fine for a test, but it does
# not install over a release (and uninstalling first deletes the token and the saved game on the device).
APK=android/app/build/outputs/apk/release/app-release.apk
SIGNER=$(ls -d "$ANDROID_HOME"/build-tools/*/apksigner 2>/dev/null | sort -V | tail -1 || true)
FP=""
[ -n "$SIGNER" ] && FP=$("$SIGNER" verify --print-certs "$APK" 2>/dev/null | sed -n 's/.*SHA-256 digest: //p' | head -1)
if [ -z "${BONI_KEYSTORE:-}" ]; then
  cp "$APK" android/app/build/outputs/apk/release/app-debug-signiert.apk
  echo "ACHTUNG: ohne BONI_KEYSTORE gebaut, mit dem Debug-Schlüssel dieses Rechners signiert (${FP:-Fingerabdruck unbekannt})."
  echo "         Diese APK installiert sich NICHT als Update über die Vereins-App. Nur zum Testen auf einem Gerät ohne App."
elif [ -f android/signatur.txt ]; then
  SOLL=$(grep -v '^#' android/signatur.txt | tr -d ' \n' | tr 'A-F' 'a-f')
  if [ "$FP" != "$SOLL" ]; then echo "FEHLER: falscher Schlüssel (SHA-256 $FP, erwartet $SOLL). Die APK wäre kein gültiges Update."; exit 1; fi
  echo "Signatur geprüft: Vereinsschlüssel (SHA-256 $FP). Installiert sich als Update."
else
  echo "Signiert mit BONI_KEYSTORE, SHA-256 $FP."
  echo "Einmal prüfen, dass das der Vereinsschlüssel ist, und den Fingerabdruck in android/signatur.txt eintragen (öffentlich, kein Geheimnis):"
  echo "  echo $FP > android/signatur.txt"
fi
