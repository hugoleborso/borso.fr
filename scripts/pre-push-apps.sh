#!/usr/bin/env bash
# The apps whose types and tests .husky/pre-push runs, one per line, from the
# changed paths it reads on stdin: each app with a changed file, then each app
# that imports a changed module of packages/shared, as ci.yml picks them. A
# shared file no import traces reaches every app. ci.yml type-checks all of them.
set -euo pipefail

changed=$(cat)
{
  sed -n 's|^apps/\([^/]*\)/.*|\1|p' <<<"$changed"
  shared=$(sed -n '\|^packages/shared/|p' <<<"$changed")
  if [ -n "$shared" ]; then
    node "$(dirname "${BASH_SOURCE[0]}")/deploy/apps-importing-changed-module.ts" \
      "$(jq -Rnc '[inputs]' <<<"$shared")" | jq -r '.[]'
  fi
} | sort -u
