#!/usr/bin/env bash
# Type-check the workspace this is run from, which is what every `typecheck`
# script calls, one tsconfig after the other. With no tsconfig named, it reads
# tsconfig.json.
#
# tsc keeps what it learned in a state file, so a second check reads again only
# what an edit can reach. That state has hidden errors here before, twice (see
# docs/dantotsus/a-typecheck-that-answered-from-an-earlier-run.md), so three
# things hold it:
#   - its name is a hash of the compiler, of the installed lockfile and of the
#     configurations, so a change of one of them starts from nothing. A type
#     that a dependency makes global (`export as namespace`, which React does)
#     is the one change TypeScript 7.1.2 still misses:
#     https://github.com/microsoft/TypeScript/issues/64967
#   - a run that finds an error is thrown away and a full check answers, so an
#     error already repaired is never repeated;
#   - each run works on its own copy and renames it, so two checks at once in one
#     checkout never share a half-written file.
# CI and the push, which sets TYPECHECK_FROM_NOTHING=1, use no state, so the
# code that leaves this checkout is always checked in full. When such a check
# finds an error that the state kept here hides, the state, the commit and the
# edits are saved, because the two earlier removals lost what would have shown
# their cause. The last line tells the seconds the caller waited, so the wait of
# an agent can be read in its transcript.
#
# tsconfig.api.json writes the types of the API that the site reads, so it runs in
# full each time: a kept state would answer without writing a file somebody erased.
#
# Usage: scripts/typecheck-workspace.sh [tsconfig…] [-- tsc options]
set -euo pipefail

root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
tsc="$root/node_modules/.bin/tsc"
states=node_modules/.cache/typecheck

configurations=()
while [ "$#" -gt 0 ] && [ "$1" != -- ]; do
  configurations+=("$1")
  shift
done
[ "$#" -eq 0 ] || shift
[ "${#configurations[@]}" -gt 0 ] || configurations=(tsconfig.json)

mkdir -p "$states"
key="$(cat "$root/node_modules/typescript/package.json" "$root/node_modules/.pnpm/lock.yaml" \
  tsconfig*.json "${BASH_SOURCE[0]}" | sha256sum | cut -c1-16)"
own="$(mktemp "$states/own.XXXXXX")"
trap 'rm -f "$own"; echo "[typecheck] $SECONDS s in ${PWD#"$root"/}" >&2' EXIT

check() { "$tsc" -p "$configuration" --noEmit --incremental --tsBuildInfoFile "$own" "$@"; }

keep_a_state_that_hid_this_error() {
  [ -s "$kept" ] || return 0
  cp "$kept" "$own"
  check "$@" >/dev/null || return 0
  local witness
  witness="$PWD/node_modules/.cache/typecheck-hidden-errors/$name-$(date +%Y%m%dT%H%M%S)"
  mkdir -p "$witness"
  cp "$kept" "$witness/state.tsbuildinfo"
  git rev-parse HEAD >"$witness/commit" 2>/dev/null || true
  git diff --binary HEAD >"$witness/edits.patch" 2>/dev/null || true
  echo "[typecheck] The state kept here hides this error. What shows it is in $witness" >&2
  [ ! -x "$root/scripts/kaizen.sh" ] || "$root/scripts/kaizen.sh" log --from typecheck \
    --where "$witness" "the kept state of tsc answers clean where a check from nothing finds an error" >&2 || true
}

for configuration in "${configurations[@]}"; do
  name="$(basename "$configuration" .json)"
  kept="$states/$name-$key.tsbuildinfo"
  status=0
  if [ "$configuration" = tsconfig.api.json ]; then
    "$tsc" -p "$configuration" "$@"
    continue
  fi
  if [ -n "${CI:-}${TYPECHECK_FROM_NOTHING:-}" ]; then
    "$tsc" -p "$configuration" --noEmit "$@" || status=$?
    [ "$status" -eq 0 ] || keep_a_state_that_hid_this_error "$@"
    [ "$status" -eq 0 ] || exit "$status"
    continue
  fi
  cp "$kept" "$own" 2>/dev/null || : >"$own"
  if [ ! -s "$own" ]; then
    check "$@" || status=$?
  elif ! check "$@" >/dev/null; then
    : >"$own"
    check "$@" || status=$?
  fi
  find "$states" -name "$name-*" ! -name "$name-$key.*" -delete 2>/dev/null || true
  mv -f "$own" "$kept"
  [ "$status" -eq 0 ] || exit "$status"
done
