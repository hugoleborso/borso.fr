---
date: 2026-12-19
introduced-at: implementation
detected-at: local
severity: low
related-pr: '#430'
fix-commits: [self]
eradication-level: 1
eradication-paths: [scripts/kaizen.sh]
time-to-detect: weeks
tags: [kaizen]
zone: scripts/kaizen.sh
recurs: none (the first entry on how the friction log is registered)
---

# The friction log that locked git stash

## User impact

The sweep of PR #526 ran `git stash push -q scripts/kaizen.sh` to measure the
old script, and git answered `error: Entry
'docs/kaizen/claude/lessons-from-pr-526.md' not uptodate. Cannot merge.`
Nothing was stashed. The stash named one path, and the error named another.
The same holds for `git stash push -u`, the way out other repository entries
name before a discard.

| Log registered with | `git stash push -u` | `git stash push <other path>` |
| --- | --- | --- |
| `git add -N` | exit 1, "not uptodate" | exit 1, "not uptodate" |
| `git add` | exit 0, one stash | exit 0, one stash |

Measured this session with git 2.43.0, in four fresh repositories holding a
committed file and a new log with one more line appended after registration.

## Causal chain

- `git stash push` refused on the sweep branch of PR #526.
  - The branch's friction log was an intent-to-add entry with lines appended
    after it.
    - `scripts/kaizen.sh` registered a new log with
      `git -C "$LOG_ROOT" add -N -- "$LOG_PATH"`, line 95 before 58a16a9d4.
      - PR #430 chose `-N` so `git status --untracked-files=no`, the merge
        hook's check, sees the log from its first line.
  - Every branch that logs one friction line carries that entry until its
    next commit.

## Root cause of occurrence

*Thought `git add -N` only makes a new file visible to `git status`, actually
git 2.43 refuses every stash while an intent-to-add entry has content the
index does not hold* (measured in the table above). Had the author known it,
`git add` gives the same visibility and leaves stash working.

## Detection failure causes

- **Tests:** `scripts/kaizen.test.ts` asserted the ` A` status that `-N`
  prints. It checked the visibility, never a git command run afterwards.
- **Kaizen:** the sweep of PR #526 decided row 29 "no-op: the red check was
  taken from the log line of row 03 instead". That reason names a
  workaround, not a cause, so the defect shipped through a sweep that saw it.
- **Frequency:** stash is rare in this repository, because hooks now save a
  patch before a discard. One sighting in 20 days (`grep -rn "not uptodate"
  docs/`, this session).

## Countermeasure

`scripts/kaizen.sh` stages a new log with `git add`. `git status
--untracked-files=no` prints `AM` instead of ` A`, so the merge hook still
sees it. The property dropped is that the next plain `git commit` no longer
leaves the header out. It carries it, which is where the log ends anyway.

## Eradication

**Type:** structural impossibility (level 1). The script no longer creates an
intent-to-add entry, so no log can lock a stash.

**Proof it can fail:** the log test now runs `git stash push -u` after a
logged line. With the script of `58a16a9d4^`, it failed (1 failed, 15
passed). With the fix, 16 passed (this session).

**Library:** none. The role is one git command.
