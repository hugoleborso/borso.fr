---
date: 2026-11-29
introduced-at: implementation
detected-at: production
severity: low
related-pr: '#430'
fix-commits: [self]
eradication-level: 2
eradication-paths: [scripts/quality/dantotsu-schema.core.ts, scripts/quality/check-dantotsu-front-matter.ts]
time-to-detect: days
tags: [ci, gates, dantotsu, github-actions]
zone: scripts/quality/weak-points.ts
weak-point: gate-measures-nothing
recurs: [the-manifest-check-that-only-ran-after-the-merge]
---

# The zone check that only ran after the merge

## User impact

The wiki workflow on `main` failed on the merge of PR #430, and on every merge
from 2026-11-27 15:17 until #424 merged on 2026-11-29 01:33. The operator's
wiki stayed on the last good build the whole time (measured, `wiki.yml` runs on
`44b40bf3`, `0da9ef49`, `fc735658`, `835914b0` and `79814b4c`, all failing at
*Build the reports*).

| | Seen | Expected |
| --- | --- | --- |
| Merge of #430 | `main` red on `wiki`, `zone .claude/hooks names no path in the repository` | The pull request's own CI refusing the zone |
| 2026-11-27 to 2026-11-29 | Five merges red on `wiki` for the same message, about other entries | One refusal, on the pull request that deleted `.claude/hooks` |

## Causal chain

- The wiki run on `main` stopped at *Build the reports*.
  - `scripts/quality/weak-points.ts` refused `the-friction-log-that-never-left-the-container`, whose zone was `.claude/hooks`.
    - PR #430's branch carried a rewrite of that entry made before #424 merged, and its zone went back from `scripts/kaizen.sh` to `.claude/hooks`, a folder #411 deleted.
      - Only the report generator resolved zones and weak points. The front matter gate that pre-commit and CI run resolved fix commits and eradication paths, never the zone.

## Root cause of occurrence

*Thought the dantotsu front matter was gated before the merge, actually the two
fields the weak-point map reads were checked only by the report that draws it.*

`selectUnresolvedReferences` lived in `scripts/quality/weak-points.core.ts` and
ran from `weak-points.ts`, which only `scripts/reports.sh standards` calls.
`.github/workflows/ci.yml` runs `check-dantotsu-front-matter.ts`, whose
`selectSchemaProblems` had no zone or weak-point check.

## Detection failure causes

- **Pre-commit and CI:** `check-dantotsu-front-matter.ts` resolved
  `eradication-paths` against the tracked paths and skipped `zone`, a field of
  the same kind.
- **Post-merge:** the wiki run caught it, on `main`, where a red run deploys
  nothing and nobody is asked to look. Five merges passed it.

## Countermeasure

The zone points back to `scripts/kaizen.sh`, where the defect lived.

## Eradication

**Type:** DevX check (level 2)

**Reference:** the commit adding this file.

```diff
- // weak-points.core.ts, run only by scripts/reports.sh after the merge
- export function selectUnresolvedReferences(dots, trackedPaths, engaged) { … }
+ // dantotsu-schema.core.ts, run by pre-commit on staged entries and by CI on all
+ ...checkPlacement(document, facts),
```

The report keeps drawing the map and no longer judges it. One gate holds the
rule, in the place that runs before the merge.

**Proof it can fail:** on the tree of `44b40bf3`, `check-dantotsu-front-matter.ts`
printed `the-friction-log-that-never-left-the-container: zone .claude/hooks names
no path` and exited 1 (measured, with the zone restored). The unit test
`refuses a zone that was never a file, as the .claude/hooks zone of PR #430 was`
plants the same zone.

**Similar instances:** `grep -n 'process.exitCode = 1' scripts/quality/*.ts scripts/architecture/*.ts`
lists the scripts that fail a run. Each one that only `reports.sh` or a
post-merge workflow calls is this class. The manifest check of
[`the-manifest-check-that-only-ran-after-the-merge`](the-manifest-check-that-only-ran-after-the-merge.md)
was the first.
