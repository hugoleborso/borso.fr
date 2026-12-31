#!/usr/bin/env bash
# Drive Safari on an iPhone simulator from a list of steps, and bring its
# pictures back. The simulator runs on a GitHub macOS machine
# (.github/workflows/iphone.yml), because this sandbox has no macOS. It opens
# public URLs only, so check a preview or production, never localhost. The
# repository is public, and so are the run's log and pictures: type no real
# password and open no real person's data.
#
# Usage:
#   scripts/iphone.sh <steps file> <output folder> [<simulator name>]
#
# One step a line. A target is a CSS selector or `text=<name>`, as in
# scripts/phone.sh, and a tap waits for its target and scrolls it into sight. A line starting with # is
# skipped.
#   open <url>
#   install <name>               adds the open page to the home screen, closes Safari and starts
#                                the app from its icon. <name> is the text under the icon.
#   tap <target>
#   type <text>                  into the focused field, with the real keyboard up
#   press <label>                a button of iOS itself, such as Not Now on its Save Password prompt
#   rotate landscape|portrait
#   pinch <scale> [<x>,<y>]      two fingers, apart above 1 and together below, around a point given in
#                                percent of the screen. 50,35 by default, which no keyboard covers.
#                                Read visualViewport.scale for the zoom it gave.
#   drag <x>,<y> <x>,<y> [<shot>]  one finger, from a point to another in percent of the screen. It
#                                lifts while moving, so the page glides on, and bounces past its edge.
#                                With a name, the finger stays down 3 s and the picture is taken then.
#   leave <ms>                   sends the app to the background, then comes back to it
#   pause <ms>
#   eval <js expression>         its value is written in run.log
#   shot <name>                  the whole screen, Safari's bars included
#
# `open` measures where the page sits on the glass, so to tap sideways, rotate first
# and open after.
#
# Every step but `open` works after `install`. A tap is measured against the page as
# it answers, so it reaches its target even when the page is drawn shifted. Compare
# the pictures to see a shift.
#
# A step that fails leaves failed-step-<n>.png and failed-step-<n>.txt, the elements
# iOS had on the screen, the steps after it still run, except after a failed install,
# and the script exits 1.
#
# IPHONE_REF=<branch> runs that branch's copy of the workflow. Default main.
# IPHONE_IOS=<version> picks the iOS of the simulator, such as 27.2. By default it is
# any version the machine has, and it was 26.2 on 2026-12-25.

set -euo pipefail

readonly WORKFLOW=repos/hugoleborso/borso.fr/actions/workflows/iphone.yml
readonly RUNS=repos/hugoleborso/borso.fr/actions/runs
readonly POLL_SECONDS=10
readonly LONGEST_RUN_POLLS=210

fail() {
  printf '[iphone] %s\n' "$1" >&2
  exit "${2:-1}"
}

[ $# -eq 2 ] || [ $# -eq 3 ] || fail "usage: scripts/iphone.sh <steps file> <output folder> [<simulator name>]" 2
[ -s "$1" ] || fail "no steps in $1" 2
steps="$(cat "$1")"
output="$2"
label="$(date -u +%H%M%S)-$$-$RANDOM"
ios=()
[ -z "${IPHONE_IOS:-}" ] || ios=(-f "inputs[ios]=$IPHONE_IOS")
mkdir -p "$output"

gh api -X POST "$WORKFLOW/dispatches" -f ref="${IPHONE_REF:-main}" \
  -f "inputs[steps]=$steps" -f "inputs[device]=${3:-iPhone 17}" -f "inputs[label]=$label" "${ios[@]}" > /dev/null

run='' status=''
for _ in $(seq "$LONGEST_RUN_POLLS"); do
  sleep "$POLL_SECONDS"
  read -r run status conclusion < <(gh api "$WORKFLOW/runs?event=workflow_dispatch&per_page=20" \
    --jq ".workflow_runs[] | select(.display_title == \"iphone $label\") | \"\(.id) \(.status) \(.conclusion)\"") || continue
  [ "$status" != completed ] || break
done
[ -n "$run" ] || fail "GitHub never listed the run 'iphone $label'"
printf '[iphone] https://github.com/hugoleborso/borso.fr/actions/runs/%s %s %s\n' "$run" "$status" "$conclusion"
[ "$status" = completed ] || fail "the run is not finished"

artifact="$(gh api "$RUNS/$run/artifacts" --jq '.artifacts[0].id // empty')"
[ -n "$artifact" ] || {
  job="$(gh api "$RUNS/$run/jobs" --jq '.jobs[0].id')"
  fail "the run left no pictures: $(gh api "${RUNS%/actions/*}/check-runs/$job/annotations" \
    --jq '[.[] | select(.annotation_level == "failure").message] | join(", ")')"
}
gh api "repos/hugoleborso/borso.fr/actions/artifacts/$artifact/zip" > "$output/iphone.zip"
unzip -oq "$output/iphone.zip" -d "$output"
rm "$output/iphone.zip"
cat "$output/run.log"
[ "$conclusion" = success ]
