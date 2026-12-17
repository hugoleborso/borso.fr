---
date: 2026-12-17
introduced-at: implementation
detected-at: local
severity: low
related-pr: '#509'
fix-commits: [self]
eradication-level: 2
eradication-paths: [scripts/kaizen.sh, scripts/kaizen.test.ts]
time-to-detect: hours
tags: [kaizen, agents, harness, self-improvement-loop, meta]
zone: scripts/kaizen.sh
weak-point: gate-measures-nothing
recurs: [worktree-agents-logged-friction-to-files-nobody-swept]
---

# The friction line refused because the session had its own worktree

## User impact

The user is the sweep. The technical validator of PR #509 had a line to log and the script refused it, so nothing from that validator reached the log.

| | Seen | Expected |
| --- | --- | --- |
| `scripts/kaizen.sh log --from technical-validator` | "this checkout is on main" and "Nothing logged" (transcript) | a line in the log of the session's branch |

## Causal chain

- The script refused the line.
  - It looked at the main checkout, which sat on `main`.
    - An agent's line goes to the first entry of `git worktree list`, always the main checkout.

      ```bash
      LOG_ROOT="$(git … worktree list --porcelain | sed -n '1s/^worktree //p')" # ❌ the session may live in another one
      ```

      - The desktop app gives each session its own worktree, so the session was in the second entry.

## Root cause of occurrence

*Thought the session that starts an agent always sits in the main checkout. Actually the desktop app puts the session in a worktree of its own, and the main checkout stays on `main`.* (Material)

The fix of 2026-12-15 was written from a cloud session, where the two are the same folder.

## Detection failure causes

- **CI tests:** the test repository had one main checkout and one agent, never a session in between.

## Countermeasure

The line is row 04 of this sweep's inventory, read from the transcript.

## Eradication

**Type:** DevX check (level 2), a test on the three-worktree layout.

**Reference:** the commit adding this file (`fix-commits: [self]`).

When the main checkout is on `main`, `log_owner` takes the one worktree whose branch contains the agent's commit. When two branches contain it, the script still refuses rather than guess.

**Proof it can fail:** with the previous `scripts/kaizen.sh`, the case "writes an agent's line into the session's own worktree when the main checkout is on main" failed.

**Similar instances:** `grep -rn "1s/^worktree" scripts` finds this fallback and the stale-skill warning of `install-repo-deps.sh`, which does want the main checkout.
