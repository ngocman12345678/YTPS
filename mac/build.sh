#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
dest="${1:-build}/Feather Tube.app/Contents"
mkdir -p "$dest/MacOS" "$dest/Resources"
swiftc -Osize -target "$(uname -m)-apple-macos13.0" -module-cache-path "${TMPDIR:-/tmp}/feather-swift-cache" mac/main.swift mac/Browser.swift -o "$dest/MacOS/FeatherTube"
cp mac/Info.plist "$dest/"
cp bench/document.js ui/ultra.js ui/scroll.js ui/filters.txt mac/probe.js ui/index.html ui/search.js ui/embed.js ui/embed-bridge.js ui/switch.js "$dest/Resources/"
if test -f mac/Icon.icns; then cp mac/Icon.icns "$dest/Resources/"; fi
codesign --force --sign - "$dest/.."

