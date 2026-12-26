#!/usr/bin/env bash
# Usage: run.sh <page url> <output folder> <simulator udid>
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
app="$(mktemp -d)/Shell.app"
mkdir -p "$app" "$2"
cp "$here/Info.plist" "$here/sampler.txt" "$app"
xcrun -sdk iphonesimulator swiftc -parse-as-library -target "$(uname -m)-apple-ios17.0-simulator" "$here/Shell.swift" -o "$app/Shell"
xcrun simctl install "$3" "$app"
xcrun simctl io "$3" recordVideo --codec h264 --force "$2/turns.mov" &
recorder=$!
sleep 2
echo "RECORD $(python3 -c 'import time; print(time.time()*1000)')" > "$2/shell.log"
inner='html,body{height:100%;overflow:hidden} #root{position:relative;height:100svh;overflow:hidden} #root>div{height:100%;min-height:0!important;overflow-y:auto} nav{position:absolute!important}'
units='nav{left:0!important;right:auto!important;bottom:auto!important;width:100vw!important;top:100svh!important;transform:translateY(-100%)}'
for round in 1 2 3 4; do
  for way in base inner units; do
    css=''; [ "$way" != inner ] || css="$inner"; [ "$way" != units ] || css="$units"
    log="$2/$round-$way.log"
    SIMCTL_CHILD_PAGE_CSS="$css" SIMCTL_CHILD_PAGE_WAY="$way" SIMCTL_CHILD_PAGE_URL="$1" \
      xcrun simctl launch --console-pty "$3" fr.borso.shell > "$log" 2>&1 &
    launched=$!
    for _ in $(seq 60); do sleep 1; ! grep -q 'MARK .* end' "$log" || break; done
    xcrun simctl terminate "$3" fr.borso.shell || true
    wait "$launched" || true
    cat "$log" >> "$2/shell.log"
  done
done
kill -INT "$recorder"; wait "$recorder" || true
grep -q 'MARK .* end' "$2/shell.log"
