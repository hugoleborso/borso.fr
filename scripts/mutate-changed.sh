#!/usr/bin/env bash
# Runs Stryker on the gated files a branch changes, one run at a time.
#
# CI calls it on every pull request with the base branch, so a surviving mutant
# fails the pull request instead of the push: Stryker took 194 s of one
# 244 s push on PR #216, and every push that touched a gated file paid it.
# Gated files are the `.core`, `.utils`, `.adapter` and `.hook` modules of each app, the
# `.core` and `.utils` modules under scripts/, the `.utils` modules of
# infra/cdk, and the `.core`, `.utils` and `.adapter` modules of packages/. A
# changed test file pulls in the source `tested-sources.core.ts` finds for it,
# because weakening a test is how a mutant comes back without the source moving.
#
# Only the statements of a module that hold a changed line are mutated, a
# function most often (`changed-statements.ts`). Stryker keeps a mutant only when
# it lies whole inside the range it is given, so a range of the changed lines
# alone would drop a condition or a block that starts one line above. A file is
# graded whole when it is new, or when its test is new or lost a line, because a
# weaker test brings back mutants of lines nobody touched.
#
# Only the file's own tests grade it (`tests-of-files.ts`). A test of another file
# used to count, so a change to that other test dropped a kill here without
# grading this file, and PR #552 left four survivors on main that way. This run is
# the only one: nothing grades a file again after the merge.
#
# `--mutate` takes one comma-separated list of plain paths: the flag does not
# accumulate, and a brace expression matches nothing.
#
# Each run reads and writes Stryker's incremental file, which a run that is cut
# never writes, so a mutant killed before, whose source and tests did not move,
# is not run again. CI caches the file per pull request.
#
# Stryker diffs only the mutated files and the test files, not a fixture or a
# config the tests import (docs/dantotsus/a-fixture-changed-and-stryker-kept-the-verdict.md).
# So the file is named after a fingerprint of the toolchain, the merge base, and
# every other code file the branch changed in that package. When one of those
# moves, the run starts from an empty file and the old one is deleted.
#
# The changed set is the branch's commits plus the working tree, untracked files
# included, so a local run grades the same files CI will once they are committed.
#
# Paths after the base keep only the changed files under them. Parallel agents
# share one working tree, so an agent grading its own app mutated the others'
# unfinished files too, on PR #290. A path may also be one file. A base below a
# merge of main grades what the merge brought, and on PR #300 three validators
# moved the base by hand to grade one feature.
#
# A large pull request splits its files over several runners, each inside the
# ten-minute budget of docs/standards/14-tool-runtime-budgets.md. `--shards`
# prints the shards as a JSON list, and MUTATION_SHARD=2/6 runs the second one.
#
# Usage: scripts/mutate-changed.sh <base-ref> [<path>...]
#        scripts/mutate-changed.sh --shards <base-ref>

set -euo pipefail

# 5,589 mutants came from about 400 kB of gated sources on the borsouvertures coach,
# and four workers graded about 130 a minute (measured 2026-12-22), so 30 kB is
# inferred to take under five minutes of a runner, installation apart.
SHARD_BYTES=30000
MOST_SHARDS=48

printing_shards=false
if [ "${1:-}" = --shards ]; then
  printing_shards=true
  shift
fi
base="${1:?usage: scripts/mutate-changed.sh <base-ref> [<path>...]}"
shift
shard="${MUTATION_SHARD:-1/1}"
gated_bytes=0
# The commits, and the working tree on top of them. Reading the commits alone
# declared a run clean while a brand-new gated file sat untracked beside it, and
# CI mutated the same file once it was committed and found a survivor: PR #281's
# dataset builder. A local run exists to predict that CI run, so it reads what
# CI will see, which is this branch plus whatever is not committed yet. Renames
# print `old -> new`; the new name is the file on disk.
committed=$(git diff --name-only "$(git merge-base "$base" HEAD)" HEAD)
uncommitted=$(git status --porcelain=v1 --untracked-files=all | sed 's/^...//;s/.* -> //')
changed=$(printf '%s\n%s\n' "$committed" "$uncommitted" | sed '/^$/d' | sort -u)
every_change="$changed"
merge_base=$(git merge-base "$base" HEAD)
# A path naming nothing filtered every change out: `talos` passed a .core.ts on PR #501.
for scope in "$@"; do [ -e "$scope" ] || { echo "[mutate-changed] no path $scope from the root" >&2; exit 2; }; done
changed=$(echo "$changed" | node "$(dirname "${BASH_SOURCE[0]}")/paths-to-grade.ts" "$@" | sort -u)
# A workspace's Stryker and Vitest configs, its browser one apart, are read by
# every run and listed by no gated file, so a change to them alone dry-runs it
# (docs/dantotsus/a-config-change-no-mutation-run-read.md). A changed `mutate`
# glob also mutates the files it newly selects, because a dry run scores nothing
# (docs/dantotsus/the-full-suite-that-mutated-hooks-gated-on-change-only.md).
# The shared Stryker files reach every workspace. A `vitest.config` runs nothing
# where `stryker.config.js` names the mutation config instead, since Stryker never
# opens it there.
if grep -qxE 'stryker\.shared\.js|stryker-zero-test-guard\.js|closed-network\.setup\.js' <<<"$changed"; then
  setup_workspaces=$(find . -maxdepth 3 -name stryker.config.js -not -path '*/node_modules/*' |
    sed -E 's|^\./||; s|/?stryker\.config\.js$||; s|^$|.|')
else
  setup_workspaces=$(echo "$changed" |
    { grep -E '(^|/)(stryker\.config\.js|vitest(\.mutation|\.timeout)?\.config\.[cm]?[jt]s)$' || true; } |
    while read -r config; do
      workspace=$(dirname "$config")
      [ -f "$workspace/stryker.config.js" ] || continue
      case "$(basename "$config")" in
        vitest.config.*) grep -q 'configFile:.*vitest\.mutation\.config' "$workspace/stryker.config.js" && continue ;;
      esac
      echo "$workspace"
    done)
fi
setup_workspaces=$(echo "$setup_workspaces" | sed '/^$/d' | sort -u)
# A new version of Vitest or Stryker changes no gated file either, and Vitest 5
# ran no test against any mutant while its dry run passed
# (docs/dantotsus/vitest-5-ran-no-test-against-any-mutant.md). So one small file
# is graded for real with the new version.
MUTATION_TOOLS="^\+ *'?(@stryker-mutator/|@?vitest|jsdom)"
grades_new_tools=false
if grep -qE "$MUTATION_TOOLS" <<<"$(git diff --unified=0 "$merge_base" -- pnpm-workspace.yaml)"; then
  grades_new_tools=true
fi

dry_runs=$(echo "$setup_workspaces" | grep -c . || true)
# The last shards take one dry run each and no file. Beside the files, archipel's
# whole suite did not end in the ten minutes of its shard on PR #582.
shards="${shard#*/}"
file_shards=$((shards - dry_runs))
[ "$file_shards" -lt 1 ] && file_shards=$shards
dealt=0

failed=()
runs=0
# Every changed gated file, whichever shard mutates it, as a path from the root,
# so the setup runs below never mutate one a second time.
mutated_by_shards=""
toolchain=(pnpm-lock.yaml stryker.shared.js stryker-zero-test-guard.js closed-network.setup.js)

# Prints the flags for the incremental file of one run. Arguments: the directory
# the run starts in, a regex for the paths its tests can import, and the files it
# mutates, as paths from the repository root.
incremental_for() {
  local directory="$1" scope="$2" mutated="$3" fingerprint
  fingerprint=$(
    {
      echo "$merge_base"
      cat "${toolchain[@]}" "$directory/stryker.config.js"
      if [ -d patches ]; then find patches -type f | sort | xargs -r cat; fi
      echo "$every_change" |
        { grep -E "$scope" || true; } |
        { grep -E '\.(ts|tsx|js|mjs|cjs|json)$' || true; } |
        { grep -vE '\.(test|spec)\.tsx?$' || true; } |
        { grep -vxF "$mutated" || true; } |
        while read -r input; do
          echo "$input"
          if [ -f "$input" ]; then cat "$input"; fi
        done
    } | sha256sum | cut -c1-16
  )
  mkdir -p "$directory/reports/mutation"
  find "$directory/reports/mutation" -maxdepth 1 -name 'incremental*.json' \
    ! -name "incremental-$fingerprint.json" -delete
  "$(dirname "${BASH_SOURCE[0]}")/keep-only-kills.sh" "$directory/reports/mutation/incremental-$fingerprint.json"
  echo "--incremental --incrementalFile reports/mutation/incremental-$fingerprint.json"
}

run_mutation() {
  local label="$1"
  shift
  echo "[mutate-changed] $label"
  runs=$((runs + 1))
  "$@" || failed+=("$label")
}

# Deals the files from the largest down, back and forth, so shards weigh alike.
# Each workspace starts at the shard after the last one served. Every one of
# them started at the first shard on PR #582, which then ran nine workspaces.
files_of_this_shard() {
  local directory="$1" files="$2"
  echo "$files" |
    while read -r file; do echo "$(wc -c < "$directory/$file") $file"; done |
    sort -k1,1nr -k2 |
    awk -v shard="${shard%/*}" -v shards="$file_shards" -v dealt="$dealt" '{
      position = NR - 1 + dealt
      round = int(position / shards); seat = position % shards
      if (round % 2 == 1) seat = shards - 1 - seat
      if (seat == shard - 1) print $2
    }' | sort
}

# One run per workspace over its changed gated files. Arguments: label, workspace,
# regex of gated paths inside it, regex of the paths its tests can import, then
# pnpm's workspace flags.
mutate_changed_in() {
  local label="$1" directory="$2" gated="$3" scope="$4" files dealing patterns own_tests
  shift 4
  files=$(echo "$changed" |
    { if [ "$directory" = . ]; then cat; else sed -n "s|^$directory/||p"; fi; } |
    { grep -E "$gated" || true; } |
    while read -r file; do if [ -n "$file" ] && [ -f "$directory/$file" ]; then echo "$file"; fi; done)
  [ -z "$files" ] && return
  if [ "$printing_shards" = true ]; then
    gated_bytes=$((gated_bytes + $(echo "$files" | sed "s|^|$directory/|" | xargs cat | wc -c)))
    return
  fi
  mutated_by_shards=$(printf '%s\n%s\n' "$mutated_by_shards" "$(echo "$files" | sed "s|^|$directory/|; s|^\./||")")
  dealing=$(echo "$files" | grep -c .)
  files=$(files_of_this_shard "$directory" "$files")
  dealt=$((dealt + dealing))
  [ -z "$files" ] && return
  # shellcheck disable=SC2086 # one path a word, and no path holds a space
  patterns=$(node "$(dirname "${BASH_SOURCE[0]}")/changed-statements.ts" "$merge_base" "$directory" $files)
  if [ -z "$patterns" ]; then
    echo "[mutate-changed] $label: no statement of $(echo "$files" | grep -c .) file(s) changed"
    return
  fi
  # shellcheck disable=SC2086 # one path a word, and no path holds a space
  own_tests=$(node "$(dirname "${BASH_SOURCE[0]}")/tests-of-files.ts" "$directory" $files)
  if [ -z "$own_tests" ]; then
    run_mutation "$label: $(echo "$files" | paste -sd' ' -) has no test of its own" false
    return
  fi
  # shellcheck disable=SC2046 # the flags hold no space but the one between them
  run_mutation "$label: $(echo "$files" | grep -c .) file(s)" pnpm "$@" exec stryker run \
    $(incremental_for "$directory" "$scope" "$(echo "$files" | sed "s|^|$directory/|; s|^\./||")") \
    --testFiles "$own_tests" --mutate "$patterns"
}

for app in $(echo "$changed" | sed -n 's|^apps/\([^/]*\)/.*|\1|p' | sort -u); do
  mutate_changed_in "$app" "apps/$app" '\.(core|utils|adapter|hook)\.tsx?$' "^apps/$app/" --filter "@borso-app/$app"
done
mutate_changed_in tooling . '^scripts/.*\.(core|utils)\.ts$' '^([^/]+$|scripts/|\.claude/)'
mutate_changed_in infra-cdk infra/cdk '^src/.*\.utils\.ts$' '^infra/cdk/' --filter @borso/infra
for package in $(echo "$changed" | sed -n 's|^packages/\([^/]*\)/.*|\1|p' | sort -u); do
  mutate_changed_in "packages-$package" "packages/$package" '\.(core|utils|adapter)\.ts$' "^packages/$package/" --filter "@borso/$package"
done

if [ "$printing_shards" = true ]; then
  shards=$(((gated_bytes + SHARD_BYTES - 1) / SHARD_BYTES))
  shards=$((shards + dry_runs))
  [ "$shards" -lt 1 ] && shards=1
  [ "$shards" -gt "$MOST_SHARDS" ] && shards=$MOST_SHARDS
  seq "$shards" | sed "s|.*|\"&/$shards\"|" | paste -sd, - | sed 's/.*/[&]/'
  exit 0
fi

newly_mutated() {
  local base_config="$1/.stryker.base.config.mjs"
  git show "$merge_base:${1#./}/stryker.config.js" > "$base_config" 2>/dev/null || echo 'export default {};' > "$base_config"
  node --input-type=module -e '
    import { globSync } from "node:fs";
    import { resolve } from "node:path";
    const [workspace, base] = process.argv.slice(1);
    const selected = async (config) =>
      new Set(((await import(resolve(config))).default.mutate ?? []).flatMap((glob) => globSync(glob, { cwd: workspace })));
    const before = await selected(base);
    console.log([...(await selected(`${workspace}/stryker.config.js`))].filter((file) => !before.has(file)).join(","));
  ' "$1" "$base_config"
  rm -f "$base_config"
}
# A new app adds every file it has, so the whole of Archipel ran a second time
# on its first branch, with no incremental file to resume from.
not_mutated_by_shards() {
  local prefix="$1/"
  [ "$1" = . ] && prefix=""
  tr ',' '\n' | sed "/^$/d; s|^|$prefix|" | { grep -vxF "$mutated_by_shards" || true; } | sed "s|^$prefix||" | paste -sd, -
}
for workspace in $(echo "$setup_workspaces" | awk -v shard="${shard%/*}" -v shards="$shards" -v before="$((file_shards % shards))" '(NR + before) % shards == shard % shards'); do
  added=$(newly_mutated "$workspace")
  remaining=$(echo "$added" | not_mutated_by_shards "$workspace")
  if [ -n "$remaining" ]; then
    # shellcheck disable=SC2046 # one path a word, and no path holds a space
    own_tests=$(node "$(dirname "${BASH_SOURCE[0]}")/tests-of-files.ts" "$workspace" $(echo "$remaining" | tr ',' ' '))
    run_mutation "$workspace: the files its changed mutate glob adds" \
      pnpm --dir "$workspace" exec stryker run ${own_tests:+--testFiles "$own_tests"} --mutate "$remaining"
  elif [ -n "$added" ]; then
    echo "[mutate-changed] $workspace: the shards mutate every file its changed mutate glob adds"
  else
    run_mutation "$workspace: dry run, its mutation setup changed" \
      pnpm --dir "$workspace" exec stryker run --dryRunOnly
  fi
done

if [ "$grades_new_tools" = true ] && [ "${shard%/*}" = 1 ]; then
  run_mutation "tooling: one file, with the new version of the mutation tools" \
    pnpm exec stryker run --testFiles scripts/tested-sources.core.test.ts --mutate scripts/tested-sources.core.ts
fi

if [ "${#failed[@]}" -gt 0 ]; then
  echo "[mutate-changed] mutation failed for: ${failed[*]}" >&2
  exit 1
fi
if [ "$runs" -eq 0 ]; then
  echo "[mutate-changed] no gated file or mutation setup changed between $base and the working tree in shard $shard, so nothing ran"
  exit 0
fi
echo "[mutate-changed] every mutation run passed ($runs run(s))"
