#!/usr/bin/env bash
# Exits 1 and lists each <img> that fell back to its alt text and each SVG
# <image> whose source fails to decode on the open agent-browser page.
# Usage: scripts/browser/broken-images.sh [agent-browser flags, such as --session phone]
set -euo pipefail

if [[ "${1:-}" == "-h" || "${1:-}" == "--help" ]]; then
  sed -n '2,4p' "$0" | cut -c3-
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
  printf '[broken-images] the scan did not run, agent-browser answered: %s\n' "$result" >&2
  exit 2
fi
if [ "$result" != '"[]"' ]; then
  printf '[broken-images] FAIL these images did not render: %s\n' "$result"
  exit 1
fi
echo '[broken-images] every <img> and SVG <image> on the page rendered'
