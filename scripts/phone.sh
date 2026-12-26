#!/usr/bin/env bash
# Real touch gestures at phone width, on an agent-browser session. A synthetic
# click is not a tap: `agent-browser click` sends a mouse press. Each verb's
# mechanism, target syntax and exit code are in the USAGE of
# scripts/browser/touch-tap.ts and scripts/browser/touch-drag.ts. The browser is
# agent-browser's own, so `agent-browser --session phone snapshot`, `screenshot`
# and `eval` work on the same page in between.
#
# Usage:
#   scripts/phone.sh start <url>                   open url in the "phone" session at 375 x 812
#   scripts/phone.sh touch '<target>' [<hold ms>]  real touch tap on the first visible match, a long press past 60 ms
#   scripts/phone.sh drag '<from>' '<to>' [<hold ms>]  real touch drag between two first visible matches; a hold presses that long before it moves
#   scripts/phone.sh swipe '<from>' <dx> <dy> [<hold ms>]  real touch swipe by dx, dy px; a hold keeps it down to screenshot mid-swipe
#   scripts/phone.sh stop                          close the session
#
# PHONE_SESSION=<your label> in front of each call gives you a session of your
# own when another agent on the machine drives a phone too. PHONE_HEIGHT=540
# in front of start gives a shorter window, such as Safari with its bars.

set -euo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")/.."

SESSION="${PHONE_SESSION:-phone}"
PHONE_WIDTH=375
DESKTOP_WIDTH=1280
PHONE_HEIGHT="${PHONE_HEIGHT:-812}"

fail() {
  printf '[phone] %s\n' "$1" >&2
  exit "${2:-1}"
}

active_tab_socket() {
  local browser tab width
  browser="$(agent-browser --session "$SESSION" get cdp-url 2>/dev/null)" &&
    tab="$(agent-browser --session "$SESSION" tab list --json |
      jq -er '.data.tabs[] | select(.active).targetId')" ||
    fail "no '$SESSION' session — scripts/phone.sh start <url>"
  width="$(agent-browser --session "$SESSION" eval 'window.innerWidth')"
  [ "$width" -lt "$DESKTOP_WIDTH" ] ||
    fail "the page is $width px wide, a desktop — agent-browser --session $SESSION set viewport $PHONE_WIDTH $PHONE_HEIGHT"
  printf '%s/devtools/page/%s' "${browser%%/devtools/*}" "$tab"
}

case "${1:-}" in
  start)
    [ $# -eq 2 ] || fail "usage: scripts/phone.sh start <url>"
    agent-browser --session "$SESSION" open "$2"
    agent-browser --session "$SESSION" set viewport "$PHONE_WIDTH" "$PHONE_HEIGHT"
    ;;
  touch)
    [ $# -eq 2 ] || [ $# -eq 3 ] || fail "usage: scripts/phone.sh touch '<target>' [<hold ms>]"
    socket="$(active_tab_socket)"
    pnpm exec tsx scripts/browser/touch-tap.ts --selector "$2" --socket "$socket" --hold "${3:-60}"
    ;;
  drag | swipe)
    if [ "$1" = drag ]; then
      [ $# -eq 3 ] || [ $# -eq 4 ] || fail "usage: scripts/phone.sh drag '<from target>' '<to target>' [<hold ms>]" 2
      destination=(--to "$3" --press "${4:-0}")
    else
      [ $# -eq 4 ] || [ $# -eq 5 ] || fail "usage: scripts/phone.sh swipe '<from target>' <dx px> <dy px> [<hold ms>]" 2
      destination=(--by "$3,$4" --hold "${5:-60}")
    fi
    socket="$(active_tab_socket)"
    pnpm exec tsx scripts/browser/touch-drag.ts --from "$2" "${destination[@]}" --socket "$socket"
    ;;
  stop)
    agent-browser --session "$SESSION" close
    ;;
  *)
    fail "usage: scripts/phone.sh start <url> | touch '<target>' [<hold ms>] | drag '<from>' '<to>' [<hold ms>] | swipe '<from>' <dx> <dy> [<hold ms>] | stop"
    ;;
esac
