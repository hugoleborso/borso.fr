#!/usr/bin/env bash
# Usage: run.sh <page url> <output folder> <simulator udid>
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
app="$(mktemp -d)/Shell.app"
mkdir -p "$app" "$2"
cp "$here/Info.plist" "$here/sampler.txt" "$app"
xcrun -sdk iphonesimulator swiftc -parse-as-library -target "$(uname -m)-apple-ios17.0-simulator" "$here/Shell.swift" -o "$app/Shell"
xcrun simctl spawn "$3" defaults write com.apple.keyboard.preferences DidShowContinuousPathIntroduction -bool true || true
xcrun simctl install "$3" "$app"
xcrun simctl io "$3" recordVideo --codec h264 --force "$2/turns.mov" &
recorder=$!
sleep 2
echo "RECORD $(python3 -c 'import time; print(time.time()*1000)')" > "$2/shell.log"
for round in 1 2 3; do
  for way in base fixed; do
    url="$1"; [ "$way" != fixed ] || url=http://localhost:4173/
    log="$2/$round-$way.log"
    SIMCTL_CHILD_PAGE_WAY="$way" SIMCTL_CHILD_PAGE_URL="$url" \
      xcrun simctl launch --console-pty "$3" fr.borso.shell > "$log" 2>&1 &
    launched=$!
    for _ in $(seq 75); do sleep 1; ! grep -q 'MARK .* end' "$log" || break; done
    xcrun simctl terminate "$3" fr.borso.shell || true
    wait "$launched" || true
    cat "$log" >> "$2/shell.log"
  done
done
kill -INT "$recorder"; wait "$recorder" || true
grep -q 'MARK .* end' "$2/shell.log"
