#!/usr/bin/env bash
# Runs Stryker on the gated files a branch changes, one run at a time.
#
# CI calls it on every pull request with the base branch, so a surviving mutant
# fails the pull request instead of the push: Stryker took 194 s of one
# 244 s push on PR #216, and every push that touched a gated file paid it.
# Gated files are the `.core`, `.utils`, `.adapter` and `.hook` modules of each app, the
# `.core` and `.utils` modules under scripts/, the `.utils` modules of
# infra/cdk, and the `.core`, `.utils` and `.adapter` modules of packages/. A changed test file pulls in its sibling source, because weakening
# a test is how a mutant comes back to life without the source moving.
#
# `--mutate` takes one comma-separated list of plain paths: the flag does not
# accumulate, and a brace expression matches nothing.
#
# Each run reads and writes Stryker's incremental file, so a mutant whose source
# and tests did not move keeps its verdict from the previous run. CI keeps those
# files in the Actions cache per pull request: a later push re-tests only what
# moved since. Stryker writes the file only when a run completes.
#
# Stryker diffs only the mutated files and the test files. A fixture, a constant
# or a config the tests import can change and every verdict is still reused: a
# fixture that lost its boundary case kept a 100 score, and one that gained it
# kept the survivor (docs/dantotsus/a-fixture-changed-and-stryker-kept-the-verdict.md).
# So the file is named after a fingerprint of what Stryker cannot see: the
# toolchain, the merge base, and every other code file the branch changed in that
# package. When one of those moves, the run starts from an empty file and the old
# one is deleted. A push that moves only gated files and tests keeps the cache.
#
# A workspace's changed files are graded in batches, one Stryker run and one
# incremental file each (batches_of below). Archipel's first branch changed
# about 185 gated files, more than one 10-minute CI job can grade, and a run cut
# by the timeout wrote nothing, so no later run got further. A batch is a piece
# of the sorted list: the same changed set always gives the same batches. A file
# added to the set moves one file into each later slice, and a moved file is
# graded afresh in its new batch.
#
# Every batch excludes the whole workspace's changed gated set from its
# fingerprint, as the single run excluded its own mutated files, so batching
# trusts Stryker's diff exactly as far as the single run did.
#
# A batch that passed leaves a marker named after a hash of everything the run
# read that can differ between two checkouts of one merge base: the toolchain,
# the workspace's Stryker config, the patches, and every code file the branch
# changed in the package, tests and gated files included, with its content.
# The next run skips a batch whose marker matches. Stryker would only have
# reused every verdict, because nothing it diffs and nothing the fingerprint
# covers has moved, but it pays its whole dry run first to learn the coverage
# its reuse rule compares (docs/knowledge/stryker-reuses-a-verdict-only-after-a-dry-run.md).
#
# MUTATE_CHANGED_BUDGET_SECONDS caps the wall time. A run starts while any of
# it is left, and a run still going when it ends is stopped. A run that might
# not fit is still started: the job ends at the budget either way, and Archipel's
# batches took 1 to 5 minutes each, so guessing from the longest one left most
# of a budget idle. Graded batches stay on disk, so the next run continues
# from them. The script then exits 3 with a message that says the check is not
# finished. A surviving mutant or a failing run exits 1 at once, with its own
# message, and no further run starts. A batch that outlasts a whole budget on
# its own would stop every re-run too, so it exits 4 and asks for smaller
# batches.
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
# Usage: [MUTATE_CHANGED_BUDGET_SECONDS=<s>] [MUTATE_CHANGED_BATCH_FILES=<n>] [MUTATE_CHANGED_BATCH_BYTES=<n>]
#        scripts/mutate-changed.sh <base-ref> [<path>...]

set -euo pipefail

base="${1:?usage: scripts/mutate-changed.sh <base-ref> [<path>...]}"
shift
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
if [ "$#" -gt 0 ]; then
  changed=$(for scope in "$@"; do
    echo "$changed" | awk -v scope="${scope%/}" '$0 == scope || index($0, scope "/") == 1'
  done | sort -u)
fi
# A Stryker run per batch pays its own dry run of the tests related to the batch.
batch_files="${MUTATE_CHANGED_BATCH_FILES:-10}"
batch_bytes="${MUTATE_CHANGED_BATCH_BYTES:-32000}"
budget="${MUTATE_CHANGED_BUDGET_SECONDS:-}"
runs=0
graded=0
left=0
outlasting=""
# Every file a run above already mutated, as a path from the root, so the setup
# runs below never mutate it a second time.
already_mutated=""
toolchain=(pnpm-lock.yaml stryker.shared.js stryker-zero-test-guard.js)

# Prints, then hashes, the inputs a run reads beyond Stryker's own diff.
# Arguments: the directory the run starts in, a regex for the paths its tests
# can import, and the changed files to leave out, as paths from the root.
hash_of_inputs() {
  local directory="$1" scope="$2" left_out="$3"
  {
    echo "$merge_base"
    cat "${toolchain[@]}" "$directory/stryker.config.js"
    if [ -d patches ]; then find patches -type f | sort | xargs -r cat; fi
    echo "$every_change" |
      { grep -E "$scope" || true; } |
      { grep -E '\.(ts|tsx|js|mjs|cjs|json)$' || true; } |
      { grep -vxF "$left_out" || true; } |
      while read -r input; do
        echo "$input"
        if [ -f "$input" ]; then cat "$input"; fi
      done
  } | sha256sum | cut -c1-16
}

# Prints the fingerprint of a workspace's incremental files and deletes the
# files a different fingerprint named. Arguments as hash_of_inputs, the last
# being every file the workspace's batches mutate.
fingerprint_for() {
  local directory="$1" scope="$2" mutated="$3" tests fingerprint
  tests=$(echo "$every_change" | { grep -E '\.(test|spec)\.tsx?$' || true; })
  fingerprint=$(hash_of_inputs "$directory" "$scope" "$(printf '%s\n%s\n' "$mutated" "$tests" | sed '/^$/d')")
  mkdir -p "$directory/reports/mutation"
  find "$directory/reports/mutation" -maxdepth 1 -name 'incremental*.json' \
    ! -name "incremental-$fingerprint-*" -delete
  echo "$fingerprint"
}

# Reads `<file> <bytes>` lines in sorted order and prints `<id> <files,...>`
# per batch. The list is cut into slices of batch_files files, and a slice
# whose source outweighs batch_bytes is cut again, greedily, into parts under
# it. Mutants grow with the source, and a slice of Archipel's bot files held 978
# mutants against 242 in the slice before it. A file over the cap is a batch on
# its own. An edit that changes a file's size re-cuts only its own slice.
batches_of() {
  awk -v files="$batch_files" -v bytes="$batch_bytes" '
    function flush() { if (list != "") print slice "." part, list; list = ""; weight = 0 }
    {
      if ((NR - 1) % files == 0) { flush(); slice++; part = 1 }
      else if (weight + $2 > bytes) { flush(); part++ }
      list = list (list == "" ? "" : ",") $1
      weight += $2
    }
    END { flush() }
  '
}

# Milliseconds since the epoch. Bash's SECONDS ticks on whole wall seconds, so
# a run started just before a tick read a second spent at once.
now_ms() {
  if [ -n "${EPOCHREALTIME:-}" ]; then
    local now="${EPOCHREALTIME/[.,]/}"
    echo $((now / 1000))
  else
    echo $(($(date +%s) * 1000))
  fi
}
started_at=$(now_ms)

# Milliseconds left in the budget.
left_ms() {
  echo $((budget * 1000 - ($(now_ms) - started_at)))
}

out_of_time() {
  [ -n "$budget" ] && [ "$(left_ms)" -le 0 ]
}

# Runs one Stryker call, unless the budget is spent. Returns 0 when it passed,
# 3 when it did not start or the budget stopped it. A failure exits at once.
run_mutation() {
  local label="$1" status=0 remaining
  shift
  if out_of_time; then
    echo "[mutate-changed] $label: not started, the time budget is spent"
    left=$((left + 1))
    return 3
  fi
  echo "[mutate-changed] $label"
  runs=$((runs + 1))
  if [ -n "$budget" ]; then
    remaining=$(left_ms)
    # timeout signals its whole process group, so Stryker's workers stop too.
    timeout --kill-after=15 "$((remaining / 1000)).$(printf '%03d' $((remaining % 1000)))" "$@" || status=$?
  else
    "$@" || status=$?
  fi
  if [ -n "$budget" ] && [ "$(left_ms)" -le 0 ] && { [ "$status" -eq 124 ] || [ "$status" -eq 137 ]; }; then
    echo "[mutate-changed] $label: stopped by the time budget, its verdicts are not kept"
    left=$((left + 1))
    # The first run had the whole budget, so the next one would stop it again.
    if [ "$runs" -eq 1 ]; then outlasting="$label"; fi
    return 3
  fi
  if [ "$status" -ne 0 ]; then
    echo "[mutate-changed] FAILED, a mutant survived or the run broke: $label" >&2
    echo "[mutate-changed] A re-run will not turn this green. Read the Stryker report above, then kill the mutant or fix the run." >&2
    exit 1
  fi
  graded=$((graded + 1))
}

# The runs of one workspace over its changed gated files, in batches. A changed
# test pulls in its sibling source. Arguments: label, workspace, regex of gated
# paths inside it, regex of the paths its tests can import, then pnpm's
# workspace flags.
mutate_changed_in() {
  local label="$1" directory="$2" gated="$3" scope="$4" files from_root fingerprint state batches total ids kept position id batch marker
  shift 4
  files=$(echo "$changed" |
    { if [ "$directory" = . ]; then cat; else sed -n "s|^$directory/||p"; fi; } |
    sed -E 's/\.(core|utils|adapter|hook)\.test\.tsx?$/.\1.ts/' |
    { grep -E "$gated" || true; } |
    while read -r file; do if [ -n "$file" ] && [ -f "$directory/$file" ]; then echo "$file"; fi; done |
    sort -u)
  [ -z "$files" ] && return
  from_root=$(echo "$files" | sed "s|^|$directory/|; s|^\./||")
  already_mutated=$(printf '%s\n%s\n' "$already_mutated" "$from_root")
  fingerprint=$(fingerprint_for "$directory" "$scope" "$from_root")
  state=$(hash_of_inputs "$directory" "$scope" "")
  batches=$(echo "$files" |
    while read -r file; do echo "$file $(wc -c < "$directory/$file")"; done |
    batches_of)
  total=$(echo "$batches" | grep -c .)
  ids=$(echo "$batches" | cut -d' ' -f1)
  # The files of a batch id the current cut no longer has.
  for kept in "$directory/reports/mutation/incremental-$fingerprint-"*.json; do
    id="${kept##*/incremental-"$fingerprint"-}"
    id="${id%%-passed-*}"
    id="${id%.json}"
    case $'\n'"$ids"$'\n' in
      *$'\n'"$id"$'\n'*) ;;
      *) rm -f "$kept" ;;
    esac
  done
  position=0
  while read -r id batch; do
    position=$((position + 1))
    marker="$directory/reports/mutation/incremental-$fingerprint-$id-passed-$(printf '%s\n%s\n' "$state" "$batch" | sha256sum | cut -c1-16).json"
    if [ -f "$marker" ]; then
      echo "[mutate-changed] $label: batch $position of $total ($id) passed on these exact inputs, skipped"
      graded=$((graded + 1))
      continue
    fi
    run_mutation "$label: batch $position of $total ($id), $(echo "$batch" | tr ',' '\n' | grep -c .) file(s)" pnpm "$@" exec stryker run \
      --incremental --incrementalFile "reports/mutation/incremental-$fingerprint-$id.json" \
      --mutate "$batch" < /dev/null || continue
    rm -f "$directory/reports/mutation/incremental-$fingerprint-$id-passed-"*.json
    echo '{"passed":true}' > "$marker"
  done <<< "$batches"
}

for app in $(echo "$changed" | sed -n 's|^apps/\([^/]*\)/.*|\1|p' | sort -u); do
  mutate_changed_in "$app" "apps/$app" '\.(core|utils|adapter|hook)\.tsx?$' "^apps/$app/" --filter "@borso-app/$app"
done
mutate_changed_in tooling . '^scripts/.*\.(core|utils)\.ts$' '^([^/]+$|scripts/|\.claude/)'
mutate_changed_in infra-cdk infra/cdk '^src/.*\.utils\.ts$' '^infra/cdk/' --filter @borso/infra
for package in $(echo "$changed" | sed -n 's|^packages/\([^/]*\)/.*|\1|p' | sort -u); do
  mutate_changed_in "packages-$package" "packages/$package" '\.(core|utils|adapter)\.ts$' "^packages/$package/" --filter "@borso/$package"
done

# A workspace's Stryker and Vitest configs are read by every run and listed by
# no gated file, so a change to them alone started nothing. PR #430 made
# borso-fr's vitest.config.ts import a file outside the app folder, which
# Stryker's sandbox does not hold, and every full-suite run on main then failed
# to build (docs/dantotsus/a-config-change-no-mutation-run-read.md). Such a
# change now dry-runs its workspace. A changed `mutate` glob also mutates the
# files it newly selects, because a dry run scores nothing and a widened glob
# turned main red after PR #527, while a full run blew the 10-minute budget
# (docs/dantotsus/the-full-suite-that-mutated-hooks-gated-on-change-only.md).
# The shared Stryker files reach every workspace.
if echo "$changed" | grep -qxE 'stryker\.shared\.js|stryker-zero-test-guard\.js'; then
  setup_workspaces=$(find . -maxdepth 3 -name stryker.config.js -not -path '*/node_modules/*' |
    sed -E 's|^\./||; s|/?stryker\.config\.js$||; s|^$|.|')
else
  setup_workspaces=$(echo "$changed" |
    { grep -E '(^|/)(stryker\.config\.js|vitest[^/]*\.config\.[cm]?[jt]s)$' || true; } |
    while read -r config; do
      workspace=$(dirname "$config")
      if [ -f "$workspace/stryker.config.js" ]; then echo "$workspace"; fi
    done)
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
# A file the glob adds that the branch also changed was mutated above, with the
# incremental file. A new app adds every file it has, so the whole of Archipel
# ran a second time on its first branch, with no incremental file to resume from.
not_mutated_yet() {
  local workspace="$1" prefix="$1/"
  [ "$workspace" = . ] && prefix=""
  tr ',' '\n' |
    while read -r file; do
      if [ -n "$file" ] && ! echo "$already_mutated" | grep -qxF "$prefix$file"; then echo "$file"; fi
    done |
    paste -sd, -
}
for workspace in $(echo "$setup_workspaces" | sed '/^$/d' | sort -u); do
  added=$(newly_mutated "$workspace")
  remaining=$(echo "$added" | not_mutated_yet "$workspace")
  if [ -n "$remaining" ]; then
    run_mutation "$workspace: the files its changed mutate glob adds" \
      pnpm --dir "$workspace" exec stryker run --mutate "$remaining" || true
  elif [ -n "$added" ]; then
    echo "[mutate-changed] $workspace: every file its changed mutate glob adds was mutated above"
  else
    run_mutation "$workspace: dry run, its mutation setup changed" \
      pnpm --dir "$workspace" exec stryker run --dryRunOnly || true
  fi
done

if [ -n "$outlasting" ]; then
  echo "[mutate-changed] CANNOT FINISH: $outlasting alone outlasted the whole ${budget} s budget, so a re-run would stop it again." >&2
  echo "[mutate-changed] Cut the batches smaller with MUTATE_CHANGED_BATCH_FILES or MUTATE_CHANGED_BATCH_BYTES." >&2
  exit 4
fi
if [ "$left" -gt 0 ]; then
  echo "[mutate-changed] NOT FINISHED, no mutant has survived so far: the ${budget} s budget ran out with $graded run(s) graded and $left left." >&2
  echo "[mutate-changed] Re-run the check. The graded batches are kept, and the next run continues with the $left left." >&2
  exit 3
fi
if [ "$graded" -eq 0 ]; then
  echo "[mutate-changed] no gated file or mutation setup changed between $base and the working tree, so nothing ran"
  exit 0
fi
echo "[mutate-changed] every mutation run passed ($graded graded, $runs run here, $((graded - runs)) skipped as already passed)"
