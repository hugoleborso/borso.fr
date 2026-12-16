#!/usr/bin/env bash
# Exits 1 and lists each <img> that fell back to its alt text, each SVG <image>
# whose source fails to decode, and each page error thrown since the last check,
# on the open agent-browser page. It clears the error buffer it read.
# Usage: scripts/browser/page-health.sh [agent-browser flags, such as --session phone]
set -euo pipefail

if [[ "${1:-}" == "-h" || "${1:-}" == "--help" ]]; then
  sed -n '2,5p' "$0" | cut -c3-
  exit 0
fi

SCAN="(async () => {
  const tags = [...document.querySelectorAll('img')].filter((img) => img.complete && img.naturalWidth === 0).map((img) => img.src.slice(0, 120));
  const sources = new Set([...document.querySelectorAll('image')].map((image) => image.getAttribute('href') || image.getAttributeNS('http://www.w3.org/1999/xlink', 'href') || '').filter((source) => source !== ''));
  const decodes = await Promise.all([...sources].map((source) => Object.assign(new Image(), { src: source }).decode().then(() => [], () => [source.slice(0, 120)])));
  return JSON.stringify([...tags, ...decodes.flat()]);
})()"

result=$(agent-browser "$@" eval "$SCAN")
result="${result//\\\"/\"}"
if [[ "$result" != '"['*']"' ]]; then
  printf '[page-health] the image scan did not run, agent-browser answered: %s\n' "$result" >&2
  exit 2
fi

errors=$(agent-browser "$@" errors) || {
  printf '[page-health] the error read did not run\n' >&2
  exit 2
}
errors=$(grep -a '^✗' <<< "$errors" || true)
agent-browser "$@" errors --clear >/dev/null

status=0
if [ "$result" != '"[]"' ]; then
  printf '[page-health] FAIL these images did not render: %s\n' "$result"
  status=1
fi
if [ -n "$errors" ]; then
  printf '[page-health] FAIL the page threw:\n%s\n' "$errors"
  status=1
fi
[ "$status" -eq 0 ] && echo '[page-health] every image rendered and the page threw nothing'
exit "$status"
