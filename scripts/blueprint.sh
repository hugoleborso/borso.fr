#!/usr/bin/env bash
# Print a blueprint, the canonical example of a layer, so that a brief or a
# person can read the shape to copy without opening an index first.
#
#   scripts/blueprint.sh list
#   scripts/blueprint.sh show <id-or-layer>...
#   scripts/blueprint.sh help
#
# `show service-orchestration` prints the blueprint's path, its usage note and
# the annotated source. `show service` prints the blueprints of that layer,
# most followed first, to choose from. Nothing is generated or cached: each run
# scans the tree, so a blueprint added a minute ago is there. `help` prints the
# annotation format for a follower and for a new blueprint.
#
# The commit gate that refuses a new unmarked file under apps/ names this
# command in its message. See scripts/blueprints/new-file-markers.core.ts.
#
# This replaced the `blueprint` skill, which only Claude Code could load.
set -euo pipefail

cd "$(dirname "$0")/.."

if [ ! -x node_modules/.bin/tsx ]; then
  echo "[blueprint] node_modules/.bin/tsx is missing in $PWD. Run pnpm install here first." >&2
  exit 1
fi

exec node_modules/.bin/tsx scripts/blueprints/blueprint-show.ts "$@"
