---
date: 2026-12-27
introduced-at: conception
detected-at: local
severity: medium
related-pr: '#618'
fix-commits: [self]
eradication-level: 4
eradication-paths: [scripts/branches-in-conflict.sh, .husky/pre-push]
time-to-detect: hours
tags: [git, kaizen, process]
zone: apps/last-loop-lepin/api/src/edition
recurs: none (two-sessions-repaired-the-same-red-main is about a red main, whose warning named no open fix. Here nothing was red, and no tool compared two unmerged branches)
---

# Last Loop: two sessions wrote the merge of two organisers' changes instead of one

## User impact

The operator asked for one rule, that two changes made at once are both kept or the later one is refused. Two sessions built it for the same two screens of Last Loop, the edition and its settings.

| | Seen | Expected |
| --- | --- | --- |
| Mechanisms written | two, one per session | one |
| Meeting the other one | 47 conflicts, once PR #615 was in production (measured by the shipping session, log of 10:25) | known before the second one was designed |
| Reviews of the discarded version | the technical reports of 0515 to 1010 and four visual reports graded it, in whole or in part | none |

No runner and no organiser saw a defect. The cost was work, and a delay for the rest of PR #618.

## Causal chain

Times are UTC, on 2026-12-27, read from the commits and from GitHub's record of the pushes.

- 10:25. `main` and `claude/simultaneous-writes` conflict on 47 files of Last Loop.
  - 08:56. PR #615 merges with its own merge of two organisers' changes.
    - 05:32. The session of PR #615 writes behaviours G18 to G24 in its spec, after a review found that a save replaced the whole edition. The spec names no other branch.
      - 04:28. The other session commits its version, `7106a6e77`, and does not push it before 07:52.
      - 04:02 and 03:38. The session of PR #615 pushes. Its pre-push compares the branch with `main` alone, and says nothing. ACTUAL silence, EXPECTED the four files below. **Line of defect:** `git merge-tree … HEAD origin/main`, the only comparison the hook made.
        - 02:35. `claude/simultaneous-writes` is on GitHub, with its rewrite of the start and the deletion of an edition in those files.

Trigger, replayed in under a second: `git merge-tree --write-tree --name-only 1f8bb4701 bfc1987c6`, the two tips GitHub held at 04:02. Among the files both had changed, it names `admin-errors.core.ts`, `editions.ts` and the two locales.

## Root cause of occurrence

*Thought a neighbour is found once, when the task is sized. Actually PR #615 only came to need this merge four hours after it started, and by then the neighbour had been on GitHub for three.*

`/route` asks « Does another branch rewrite these files? » before the first change, and nowhere else. It asked for a diff per unmerged branch. A squash merge leaves its branch unmerged in git's eyes, and `git ls-remote` lists 451 of them, so the answer it asked for could not be read (measured). Whether either session ran it is unknown: neither spec names the other branch. (Method)

## Detection failure causes

- **`/route`:** it reads the branches of the first hour, and the scope of both sessions grew later.
- **pre-push:** it asks whether GitHub could merge the branch into `main`. A branch that is not merged yet is not in `main`.
- **`one-pull-request-per-session` and the list of open pull requests:** PR #618 opened at 14:04, ten hours after the overlap began.

## Countermeasure

The shipping session dropped its version of the edition's merge, kept the one of `main`, and rewrote its spec to hold only what it adds.

## Eradication

**Type:** detection (level 4).

**Reference:** the commit adding this file.

```diff
+scripts/branches-in-conflict.sh >&2 || true
```

Each push now merges the branch, in memory, with every other `claude/` branch of the last two days, and names the files both changed and git cannot join. It leaves out documents, and the tips GitHub has merged by squash. It never refuses, because the two sessions may be right to go on. It took 0.4 to 1.3 s here, most of it the call to GitHub.

It stops at level 4. Two sessions that push nothing stay invisible to each other, and a session can skip the line. A refusal would hold a push for work its author cannot finish.

**Proof it can fail:** run on the commit PR #615 pushed at 04:02, with the other branch at the tip it had then, it printed `[same-files] …, not merged, conflicts with this branch in:` followed by those four files. That is 90 minutes before the second merge was designed. `scripts/branches-in-conflict.test.ts` plants a rewrite of the same code, then a merged, an old and an unrelated branch.

**Similar instances:** `grep -rln "two sessions" docs/dantotsus` lists the other meetings of two sessions, on one branch and on a red `main`. Each has its own check.
