#!/usr/bin/env bash
# Log one piece of friction to the branch's friction log, the file
# `/after-task-kaizen` reads after the merge.
#
#   scripts/kaizen.sh log --where "pnpm blueprints, run from apps/pragma" "the error names a path that never existed"
#   scripts/kaizen.sh log --from audit-stage-r2 --where "/sessions/<id>, the +1 button" "tapping +1 twice moves the counter and not the chart"
#   scripts/kaizen.sh show
#   scripts/kaizen.sh balance [<base-ref>]
#
# The log is `docs/kaizen/<branch>.md`, a tracked file the branch commits like
# any other, so it goes wherever the branch goes. Every defect of the gitignored
# per-checkout `KAIZEN.md` it replaced came from the log and the branch living
# in two places. `grep -l 'kaizen.sh archive' docs/dantotsus/*.md` finds them,
# with the log's other defects.
#
# One branch, one file. A Claude Code agent worktree is on a throwaway branch
# `worktree-agent-<id>`, so its lines go to the main checkout's log, the branch
# the pull request ships. Each line is one O_APPEND write, so the main session
# and its agents share the file without a conflict. No merge driver is needed,
# and none is used: GitHub's merge applies none
# (the-union-merge-only-this-checkout-could-see).
#
# A new log is staged with `git add`, never `-N`, which makes `git stash` fail,
# so `git status` and the merge hook's uncommitted-work check see it at once.
#
# `--from` names the writer, because the sweep reads differently depending on
# who hit the friction: the same line from four different agents is a systemic
# problem, and from one is a local one. Nothing in the environment identifies a
# subagent, so the prompt that spawns it says which label to use. Defaults to
# $KAIZEN_AGENT, then to `main`.
#
# Every entry is a single short line opened O_APPEND, which the kernel writes
# atomically under PIPE_BUF, so a dozen agents appending at once interleave
# lines rather than characters.
#
# What belongs here: a defect, a vendor surprise, a correction you were given
# twice, a tool that failed in a way that named the wrong problem, an
# instruction you misread. **What you saw, and where you saw it.** Never the
# cause, never the fix. The sweep starts from the bare observation and asks why
# until it reaches the cause. A cause written in the moment is the guess you
# already had, and it steers the sweep toward the eradication that guess
# implies: on 2026-11-27 a line blamed the validators for a public API field,
# before anyone had looked at why the field existed. So `log` refuses a line
# without `--where`: the place is what lets the sweep go and look for itself.
#
# Logging is `log`, or a line opening on `--from` or `--where`, the form older
# briefs show. Any other first word is refused: when the sentence was the
# fallback branch, a mistyped `list` was logged (the-friction-log-that-recorded-a-typo).

set -euo pipefail

REPO_ROOT="$(cd "$(dirname "$(realpath "${BASH_SOURCE[0]}")")/.." && pwd)"
LOG_DIRECTORY="docs/kaizen"
DEFAULT_BRANCH="main"

USAGE='usage: scripts/kaizen.sh log [--from <label>] --where "<command, URL, screen or file:line>" "<what you saw>" | show | balance [<base-ref>] | help'

# The checkout and branch that own the log. A validator's worktree is reset
# onto a commit and an agent's sits on a throwaway branch, so their lines go to
# the checkout they came from, or to the one worktree whose branch holds it.
log_owner() {
  LOG_ROOT="$REPO_ROOT"
  case "$(git -C "$LOG_ROOT" symbolic-ref --short -q HEAD || true)" in
    '' | worktree-agent-*)
      LOG_ROOT="$(git -C "$REPO_ROOT" worktree list --porcelain | sed -n '1s/^worktree //p')"
      [ "$(git -C "$LOG_ROOT" symbolic-ref --short -q HEAD)" != "$DEFAULT_BRANCH" ] || {
        owners="$(git -C "$REPO_ROOT" for-each-ref --contains HEAD --format='%(refname:short) %(worktreepath)' refs/heads |
          sed -nE "/^(worktree-agent-|$DEFAULT_BRANCH )/d; s/^[^ ]+ (.+)/\1/p")"
        [ "$(wc -l <<< "$owners")" -ne 1 ] || LOG_ROOT="${owners:-$LOG_ROOT}"
      } ;;
  esac
  LOG_BRANCH="$(git -C "$LOG_ROOT" symbolic-ref --short -q HEAD || true)"
  LOG_PATH="$LOG_DIRECTORY/$LOG_BRANCH.md"
  if [ -z "$LOG_BRANCH" ] || [ "$LOG_BRANCH" = "$DEFAULT_BRANCH" ]; then
    printf 'scripts/kaizen.sh: the log is committed with its branch, and this checkout is on %s. Branch first. Nothing logged.\n' \
      "${LOG_BRANCH:-no branch}" >&2
    return 1
  fi
}

log_line() {
  local writer="${KAIZEN_AGENT:-main}" where='' file entry
  while [ "${1:-}" = '--from' ] || [ "${1:-}" = '--where' ]; do
    [ -n "${2:-}" ] || { printf '%s\n' "$USAGE" >&2; exit 1; }
    if [ "$1" = '--from' ]; then writer="$2"; else where="$2"; fi
    shift 2
  done
  [ -n "$*" ] || { printf '%s\n' "$USAGE" >&2; exit 1; }
  if [ -z "$where" ]; then
    printf 'scripts/kaizen.sh: say where you saw it with --where "<command, URL, screen or file:line>". Write what you saw, not why it happened: the sweep finds the cause. Nothing logged.\n%s\n' "$USAGE" >&2
    exit 1
  fi
  log_owner || exit 1
  file="$LOG_ROOT/$LOG_PATH"
  mkdir -p "$(dirname "$file")"
  # noclobber creates the file only when it is absent, so two agents starting
  # the log at once cannot truncate each other's first line.
  if (set -C; printf '# Friction log of %s\n\nAppended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.\n\n' \
    "$LOG_BRANCH" > "$file") 2>/dev/null; then
    git -C "$LOG_ROOT" add -- "$LOG_PATH" 2>/dev/null || true
  fi
  # One line, one write. Newlines in the argument would break that guarantee,
  # so they collapse to spaces.
  entry="$(printf '%s (where: %s)' "$*" "$where" | tr '\n' ' ')"
  writer="$(printf '%s' "$writer" | tr '\n ' '--')"
  printf -- '- [%s] `%s` %s\n' "$(date -u '+%Y-%m-%d %H:%M')" "$writer" "$entry" >> "$file"
  printf '\033[36m[kaizen]\033[0m logged as %s: %s\n' "$writer" "$entry"
}

case "${1:-}" in
  log | --from | --where)
    [ "$1" != log ] || shift
    log_line "$@"
    ;;
  show)
    log_owner || exit 1
    cat "$LOG_ROOT/$LOG_PATH" 2>/dev/null || printf 'no %s yet\n' "$LOG_PATH"
    ;;
  balance)
    # A sweep earns its additions by deleting or simplifying code, so only code
    # counts: no markdown, hook tally, lockfile, test snapshot or test, and no line removed
    # from a skill or an agent definition. The operator's choices of
    # 2026-11-19, 2026-11-26 and 2026-11-27; the PR #421 sweep had cut a skill
    # to pass. A balance-waiver.md the sweep commits records the operator's
    # waiver in his words and lets the sweep through.
    not_counted='.*[.]md|docs/quality/hook-firings/.*|pnpm-lock[.]yaml|.*/__snapshots__/.*|.*[.]test[.](ts|tsx|js)'
    base="${2:-origin/main}"
    merge_base="$(git -C "$REPO_ROOT" merge-base "$base" HEAD)" ||
      { printf 'scripts/kaizen.sh: cannot compare with %s; fetch origin first\n' "$base" >&2; exit 2; }
    numstat="$(git -C "$REPO_ROOT" diff --numstat --no-renames "$merge_base"
      git -C "$REPO_ROOT" ls-files -z --others --exclude-standard |
        (cd "$REPO_ROOT" && xargs -0 -r wc -l) | awk '$2 != "total" { print $1 "\t0\t" $2 }')"
    read -r added removed < <(printf '%s\n' "$numstat" |
      grep -vE "	($not_counted)\$" |
      awk '{ added += $1; if ($3 !~ "^[.]claude/(skills|agents)/") removed += $2 }
        END { print added + 0, removed + 0 }')
    asked="$(git -C "$REPO_ROOT" diff --unified=0 "$merge_base" -- 'docs/features/meta/lessons-*/inventory.md' |
      grep -E '^\+\|.*\| question[^|]*\|$' || true)"
    [ -z "$asked" ] || {
      printf 'A sweep fixes the defects it finds and asks him nothing about them, even when the fix deploys an application. He merges it then. Fix these rows, or ask a product call before the sweep ships and write his answer.\n' >&2
      printf '%s\n' "$asked"
      exit 1
    }
    printf 'Balance: added %s, removed %s outside what a sweep does not count\n' "$added" "$removed"
    if grep -qE '	docs/features/meta/lessons-[^/]+/balance-waiver[.]md$' <<< "$numstat"; then
      printf 'Waived by the operator: see the sweep'"'"'s balance-waiver.md\n'
      exit 0
    fi
    [ "$added" -le "$removed" ] || {
      printf 'This sweep adds more code than it removes. Delete or simplify code to earn the additions.\n' >&2
      printf 'For each file you wrote, name its role and look for it in a package already installed (node_modules/.modules.yaml) before keeping it. Offer that option to the operator even when it costs something he sees.\n' >&2
      printf 'Then remove what each addition replaces, or clean up elsewhere, until this passes.\n' >&2
      exit 1
    }
    ;;
  help | --help)
    # Reason and goal only. A wrong call prints the forms.
    cat <<HELP
The friction log is what a post-merge sweep starts from. Log a friction the
moment it happens, as what you saw and where you saw it, never the cause or the
fix: a cause written in the moment is the guess you already held, and it steers
the sweep toward the eradication that guess implies. The log is a tracked file
of the branch, so it ships with the work and every agent of the task writes to
the same one.

balance is the sweep's own gate. A sweep earns the code it adds by deleting or
simplifying code, and this prints the count and refuses a sweep that adds more
than it removes. Only the operator waives it, on his own initiative.
HELP
    ;;
  *)
    printf 'scripts/kaizen.sh: "%s" is not a subcommand. Nothing logged.\n%s\n' "${1:-}" "$USAGE" >&2
    exit 1
    ;;
esac
