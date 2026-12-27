---
date: 2026-12-26
introduced-at: implementation
detected-at: local
severity: low
related-pr: '#173'
fix-commits: [self]
eradication-level: 1
eradication-paths: [scripts/local-postgres.sh]
time-to-detect: weeks
tags: [postgres, agents, sandbox, harness, visual-validation]
zone: scripts/local-postgres.sh
recurs: [four-worktrees-one-test-database, the-second-worktree-that-ran-the-first-ones-api]
---

# The database that followed the folder you stood in

## User impact

On PR #595 three agents asked for the address of their local Pragma database and got one that does not exist (friction log, 25 December 18:07, 26 December 11:13 and 17:30).

| | Seen | Expected |
| --- | --- | --- |
| `<worktree>/scripts/local-postgres.sh url pragma dev`, called from another folder | `pragma_dev_3040902861`, which no server created | `pragma_dev_441446362`, the one the worktree's server reads |
| The visual check of 11:13 | the script stopped on that name, left an empty file of ids, and the next run opened addresses with `undefined` in them | the rows loaded |

## Causal chain

- The script printed the name of a database nobody had made.
  - The key in the name was computed from another folder.
    - The script asks git for the checkout of the current folder, not for its own.

      ```bash
      CHECKOUT_ROOT=$(git rev-parse --show-toplevel 2>/dev/null || pwd -P)
      ```

      - The validators keep their scripts in a scratch folder, outside every checkout, and call the worktree's script by its absolute path.

## Root cause of occurrence

*Thought a script runs in the checkout it belongs to, actually `git rev-parse --show-toplevel` answers for the folder the caller stands in.*

The git documentation of `--show-toplevel` says "Show the (by default, absolute) path of the top-level directory of the working tree". That is the working tree of the current directory. `scripts/dev-server.sh`, the neighbour, computes its root from `$0`.

## Detection failure causes

- **Local:** each `package.json` calls `../../scripts/local-postgres.sh` from its own application, where the two folders are the same.
- **The script:** `url` prints a name without asking whether the database exists.
- **The sweep of PR #582:** its row 06 met a wrong database name and merged it into the entry on the server's checkout, which fixed the server alone.

## Countermeasure

The key comes from the script's own folder. Inside a checkout the name does not change, so no local data is lost.

## Eradication

**Type:** structural impossibility (level 1). The current folder is no longer an input of the name.

**Reference:** the commit adding this file.

```diff
-  CHECKOUT_ROOT=$(git rev-parse --show-toplevel 2>/dev/null || pwd -P)
+  CHECKOUT_ROOT=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd -P)
```

**Proof it can fail:** the old script printed `borso_probe_dev_186627034` from the repository and `borso_probe_dev_3514440038` from `/tmp`. The new one prints the first name from the repository, from `/tmp` and from `apps/talos`.

**Similar instances:** `grep -rn 'show-toplevel' scripts .husky` finds two, both in hooks that must judge the folder a call runs in, `hook-runner.adapter.ts:56` and `merge-strands-no-work.core.ts:16`.
