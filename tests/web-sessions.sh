#!/bin/sh
# Isolate WebKit from the real app's bundle and persistent profiles.
set -eu
cd "$(dirname "$0")/.."
bundle=build/checks/WebSessionTests.app/Contents
mkdir -p "$bundle/MacOS"
sed 's/<string>FeatherTube<\/string>/<string>WebSessionTests<\/string>/;s/app.feather.tube</app.feather.tube.session-test</;s/Feather Tube/Feather Tube Session Test/' mac/Info.plist >"$bundle/Info.plist"
swiftc -target "$(uname -m)-apple-macos13.0" -module-cache-path "$TMPDIR/feather-swift-cache" mac/Browser.swift tests/WebSessions.swift -o "$bundle/MacOS/WebSessionTests"
codesign --force --sign - "$bundle/.."
for phase in write read logout; do
    "$bundle/MacOS/WebSessionTests" "$phase"
done
