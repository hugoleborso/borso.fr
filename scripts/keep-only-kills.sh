#!/usr/bin/env bash
# Drops every verdict but the kills from Stryker's incremental file, when there
# is one. Stryker keeps the failing verdict of a module constant after its test
# arrives (docs/dantotsus/the-verdict-no-test-could-clear.md).
#
# Usage: scripts/keep-only-kills.sh <incremental-file>

set -euo pipefail

[ -f "$1" ] || exit 0
kills=$(jq -c '.files[].mutants |= map(select(.status == "Killed"))' "$1")
echo "$kills" > "$1"
