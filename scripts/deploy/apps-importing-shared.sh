#!/usr/bin/env bash
# Prints, as a JSON array, the apps that depend on @borso/shared when the
# paths-filter changes it receives name the `shared` key, and `[]` otherwise.
#
# packages/shared is not an app, so no app filter matches a change to it. The
# workflows that read .github/path-filters.yml add these apps to their
# candidates: deploy.yml and preview.yml synthesize them and deploy only those
# whose output changed. ci.yml tests the apps that import a changed module, which
# `apps-importing-changed-module.ts` prints. An app is read off its own
# manifest, so this list never needs updating by hand.
#
# Usage: scripts/deploy/apps-importing-shared.sh '<paths-filter changes JSON>'

set -euo pipefail

changes="${1:?usage: scripts/deploy/apps-importing-shared.sh '<changes JSON>'}"
cd "$(dirname "${BASH_SOURCE[0]}")/../.."

if ! jq -e 'index("shared")' <<<"$changes" >/dev/null; then
  echo '[]'
  exit 0
fi

for manifest in apps/*/package.json; do
  if jq -e '.dependencies["@borso/shared"] // .devDependencies["@borso/shared"]' "$manifest" >/dev/null; then
    basename "$(dirname "$manifest")"
  fi
done | jq -R . | jq -sc .
