---
date: 2026-12-19
introduced-at: implementation
detected-at: local
severity: medium
related-pr: '#446'
fix-commits: [self]
eradication-level: 4
eradication-paths: [scripts/install-repo-deps.sh]
time-to-detect: hours
tags: [ci, github-actions, kaizen, session-start, process]
zone: scripts/install-repo-deps.sh
recurs: [a-red-main-reported-to-a-page-nobody-opens]
---

# Two sessions repaired the same red main

## User impact

`main`'s full suite turned red when PR #527 merged, on 2026-12-19 at 11:51 UTC. The sweep of PR #527 opened PR #528 at 12:11 with the fix. At 15:28 the operator merged PR #495 and wrote "J'ai merge. Fix main" to its session. That session wrote the same fix a second time.

| | Seen | Expected |
| --- | --- | --- |
| The session of PR #495, 13:07 | "Le démarrage de session signale que `main` est rouge … Je ne l'ai pas examiné." (measured, the transcript) | it reads that PR #528 is open on that failure |
| 15:31 to 15:45 | a second fix of the Stryker hook list, PR #529, green on `c81e1c813` (measured, `gh api`) | no second pull request |
| 15:47 | PR #528 merged, and PR #529 became empty | one fix, merged once |
| 16:51 to 17:04 | three operator messages to learn that PR #529 was not needed and to close it | none |

PR #529 was closed unmerged at 17:03. Its only content left was a friction log.

## Causal chain

- The operator spent three messages on a pull request that carried nothing.
  - PR #529 repeated the fix PR #528 held.
    - The session went from the failing run to the cause without asking who was already on it.
      - The SessionStart warning said "main is red … Fix it in its own pull request first" and named only the failing run.
        - The run it named was the newest red one, on PR #495's merge. The merge that turned `main` red, PR #527, was three hours older and nowhere in the line.

## Root cause of occurrence

*Thought a red `main` has no owner until this session takes it, because the warning names a run and an order. Actually the pull request that breaks `main` gets a sweep, and that sweep's pull request is the usual place for the fix. It was open for 3 h 17 min when the operator asked.* (Information)

`scripts/install-repo-deps.sh` section 8b printed one run URL. The operator could not know either: PR #528's title is "docs: lessons from PR #527", and nothing on his screen tied it to the red suite.

## Detection failure causes

- **SessionStart:** the warning tells every session to fix, so two sessions that start under the same red both do.
- **The earlier sweep:** PR #530's inventory row 16 saw the warning go stale after a fix merged and closed it as a no-op.
- **The hook that found it:** `merge-on-moved-base` refused the merge of PR #529 at 16:51 because `main` had moved on the same files. It is the only reason the duplicate was not merged on top of the fix.

## Countermeasure

The session merged `main` into PR #529, saw it held nothing but its log, and closed it on the operator's word at 17:03.

## Eradication

**Type:** detection (level 4).

**Reference:** the commit adding this file.

The warning now carries what a session needs to see that someone is on it:

- the first line of the commit `main` has been red since, read from the run of consecutive failures,
- whether a later commit's run is still going, which is the case right after a fix merges,
- the open pull requests, by number and title.

Run on this branch while PR #528's fix was merged and its run unfinished, it printed: `main is red, full-suite failed at …/runs/50504976010, red since "docs: lessons from PR #526 (#527)", and the run of a later commit has not finished. Fix it in its own pull request first, unless an open one already does: #521 docs: lessons from PR #509; …` (measured, this sweep).

It stops at level 4. Nothing refuses a second fix, and a session can still skip the line. Whether the session that is told "Fix main" should also merge its fix alone is a separate question, in [`a-fix-the-operator-ordered-waited-for-his-merge`](./a-fix-the-operator-ordered-waited-for-his-merge.md).

**Proof it can fail:** the line above is the measured output. With `main` green the query selects nothing and no warning prints (inferred from the `select(.conclusion == "failure")` it keeps, not run against a green `main` today, because `main`'s last finished run is red).

**Similar instances:** `grep -n WARN scripts/install-repo-deps.sh` lists the script's other warnings. Each names a tool this container lacks, not work another session may hold.
