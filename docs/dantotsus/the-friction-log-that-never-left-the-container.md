---
date: 2026-10-27
introduced-at: conception
detected-at: review
severity: medium
related-pr: '#199'
fix-commits: [self]
eradication-level: 1
eradication-paths: [scripts/kaizen.sh, scripts/kaizen.test.ts]
time-to-detect: 2 days
tags: [self-improvement-loop, harness, hooks, agents, meta]
zone: scripts/kaizen.sh
weak-point: prose-stands-in-for-a-check
recurs: [a-knowledge-entry-did-not-stop-the-second-hit]
---

# The friction log that never left the container

## User impact

PR #199 was built on claude.ai/code and merged from a laptop two days later.
The sweep that was supposed to read its friction log opened `KAIZEN.md` and
found five entries about a different feature. Everything PR #199 had learned
the hard way had to be rebuilt from thirteen commit messages, a CI history and
a pull-request body. Expected: the sweep reads PR #199's own friction lines.

## Causal chain

- The sweep found no friction log for PR #199.
  - The log lived only in the hosted container, which was reclaimed when the
    session ended. The sweep ran later on a laptop.
    - `scripts/kaizen.sh archive <slug>`, which copies the log into the
      branch, was never run.
      - CLAUDE.md asked for it in a paragraph addressed to a session about to
        finish. Commit `8356cd798`, written by an agent, wrote it:

        > **On a hosted session, archive it before you finish.**

        Finishing is not an event. No call happens at that moment for a hook
        to attach to, and no file's state says whether the step was taken.
        - The step exists only because commit `9d698e854` made the log a
          gitignored "Per-session kaizen scratch file ... Local-only by
          design", outside the branch. The same commit message that wrote the
          paragraph records the first near-loss, "33 entries from twelve
          different agent labels", and answered it with prose. **Method.**

## Root cause of occurrence

*Thought an instruction aimed at the end of a session will be followed,
actually a session has no end it can act on, and the one moment the log and
the branch are provably in the same place is the pull request.* Method: the
process put a required step at a moment that does not exist, to carry a file
the design kept out of the branch.

## Detection failure causes

- **Linter:** the file is gitignored, so nothing lints it.
- **CI:** CI sees the branch. A file that was never meant to be committed is
  invisible there.
- **Code review:** a missing archive looks exactly like a task with no
  friction, which is a legitimate outcome.
- **The loop itself:** `/after-task-kaizen` discovers the loss at the one
  moment it can do nothing about it.

## Countermeasure

`gh pr create` refuses while the friction log holds entries and the branch
commits no archive of it. The refusal names the command.

## Eradication

**Type:** structural impossibility (level 1), which replaced the level 2 check below

> **Superseded mechanism.** The log is no longer gitignored, so it travels with the branch like the code. A new log is registered as intent-to-add, so `git status` shows it and the merge hook `merge-strands-no-work` refuses a merge that would leave its lines uncommitted. The `gh pr create` count this entry shipped is deleted. The log is now `docs/kaizen/<branch>.md`, a tracked file the branch commits from its first line, written by `scripts/kaizen.sh log`. `archive`, the drain, the session id and parking, `sweep-input`, the `gh pr create` count and the gitignore lines are deleted.

**Reference:** PR #202 · commit `self`

**The actual fix:** the pull request is the event CLAUDE.md's paragraph did not
have.

```diff
+if [[ -f "$KAIZEN_FILE" ]]; then
+  LOGGED="$(grep -c '^- \[' "$KAIZEN_FILE" || true)"
+  ARCHIVED_HERE="$(git -C "$REPO_ROOT" diff --name-only origin/main...HEAD 2>/dev/null \
+    | grep -c "^$FEATURES_DIRECTORY/.*/kaizen\.md$" || true)"
+  if [[ "$LOGGED" -gt 0 && "$ARCHIVED_HERE" -eq 0 ]]; then
+    echo "[open-pr] the friction log holds $LOGGED entr(y/ies) and this branch commits no archive of it." >&2
+    exit 2
+  fi
+fi
```

The archive has to be on *this* branch. Asking whether one exists anywhere
answers yes for every branch, because the tree holds every past feature's log —
which is the version of this check that was written first and passed on a
branch that archived nothing.

It fired on this very pull request, on five entries from the talos work that
had been sitting unswept in the log; they are archived with the rest.

**And the archive could not be committed from a Mac.** `.gitignore` carried the
pattern unanchored:

```diff
-KAIZEN.md
+/KAIZEN.md
```

An unanchored pattern matches at every depth, and on a case-insensitive
filesystem it also matches `kaizen.md`, which is the name `archive` writes. So
`git add` skipped the archive in silence, on the machine where this sweep ran,
while every archive committed before this one came from a Linux container where
the two names differ. The gate above would have refused every pull request from
a Mac, forever, for a file the repository would not accept — which is how this
was found, one command after the gate started working.

**Sibling defects swept:** none. The `archive` subcommand already merges rather
than overwrites, after a task where three agents archiving in turn left only
the last one's entries.
