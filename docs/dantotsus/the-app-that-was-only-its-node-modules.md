---
date: 2026-12-24
introduced-at: implementation
detected-at: local
severity: low
related-pr: '#55'
fix-commits: [self]
eradication-level: 1
eradication-paths: [scripts/gates/app-registration.gate.ts, commitlint.config.js, scripts/pr/deploy-fanout.ts]
time-to-detect: 131 days
tags: [app-registration, gates, commitlint, worktrees, meta]
zone: scripts/gates/app-registration.gate.ts
recurs: none (a folder that is no application is another class than lists that disagree)
---

# The app that was only its node_modules

## User impact

| | Seen | Expected |
| --- | --- | --- |
| A commit on `mois-des-darons` | refused, `mois-du-daron has no filter in .github/path-filters.yml` | committed |

The session had touched nothing of that name.

## Causal chain

- The commit was refused over an application that does not exist.
  - Why? The gate looped over `apps/*/`, and `apps/mois-du-daron` was on disk.
    - Why was it there? The worktree was cut from a `main` 14 commits old, installed, then moved to today's `main`, where the application has another name.
      - Why did the folder survive? Git removes the files it tracks and leaves the ignored ones, here `node_modules`.

## Root cause of occurrence

*Thought a folder under `apps/` is an application, actually an application is
what git tracks there, and the disk also holds what git left behind.*

## Detection failure causes

- **CI:** each run checks out an empty disk, so the two never differ there.
- **Tests:** the gate's fixtures built a tree without git, so they could not tell the two apart.

## Countermeasure

Deleting the folder unblocked that commit. The next rename would bring it back
in every older worktree.

## Eradication

**Type:** structural impossibility (level 1). The three readers take the list
from `git ls-files`, so a leftover folder is not in it.

**Reference:** the commit adding this file.

```diff
-for app_directory in apps/*/; do
+apps=$(git ls-files apps | cut -d/ -f2 | sort -u)
+for slug in $apps; do
```

**Proof it can fail:** with `apps/ghost/node_modules` planted, the former gate
exits 1 with `ghost has no filter`, and the new one exits 0. A tracked
application without a filter is still refused, by a test.

**Similar instances:** `grep -rn "readdirSync(.*apps" scripts commitlint.config.js`
found the commit scopes and the deploy fan-out, both moved. The other two look
for migrations or imports inside each folder, and a leftover has none.
