#!/usr/bin/env bash
# Usage: run.sh <page url> <output folder> <simulator udid>
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
app="$(mktemp -d)/Shell.app"
mkdir -p "$app" "$2"
cp "$here/Info.plist" "$here/sampler.txt" "$here/screens.txt" "$app"
xcrun -sdk iphonesimulator swiftc -parse-as-library -target "$(uname -m)-apple-ios17.0-simulator" "$here/Shell.swift" -o "$app/Shell"
xcrun simctl install "$3" "$app"
xcrun simctl io "$3" recordVideo --codec h264 --force "$2/turns.mov" &
recorder=$!
sleep 2
echo "RECORD $(python3 -c 'import time; print(time.time()*1000)')" > "$2/shell.log"
SIMCTL_CHILD_PAGE_URL="$1" xcrun simctl launch --console-pty "$3" fr.borso.shell >> "$2/shell.log" 2>&1 &
for _ in $(seq 240); do sleep 1; ! grep -q 'MARK .* end' "$2/shell.log" || break; done
kill -INT "$recorder"; wait "$recorder" || true
xcrun simctl terminate "$3" fr.borso.shell || true
grep -q 'MARK .* end' "$2/shell.log"
