---
date: 2026-12-22
introduced-at: implementation
detected-at: ci
severity: medium
related-pr: '#495'
fix-commits: [self]
eradication-level: 1
eradication-paths: [scripts/hooks/checks/api-change-needs-validation.core.ts]
time-to-detect: minutes
tags: [gates, hooks, ci, validation, meta]
zone: scripts/hooks/checks/api-change-needs-validation.core.ts
recurs: [the-review-gate-that-only-watched-the-door]
---

# The app that signed for its neighbour

## User impact

| | Seen | Expected |
| --- | --- | --- |
| Opening PR #546 | the local hook let it through, then CI went red on `check-feature-records.ts` | the hook refuses with CI's reason, before the pull request exists |
| Cost | one red [run](https://github.com/hugoleborso/borso.fr/actions/runs/50943734601), one more commit, one more full CI run | none |

## Causal chain

- CI refused a pull request the hook had accepted.
  - Why? The branch changed 23 API files of pragma, and its spec and reports sat under `docs/features/talos/`.
    - Why did the hook accept? It asked whether any technical report changed, in any app's folder.

      ```ts
      if (codeFiles.length > 0 && !changed.some(isTechnicalReport)) // ❌ any app's report
      ```
      - Why did CI ask more? `checkFeatureRecords` asks per app, and the hook imported its helpers but not the rule.

## Root cause of occurrence

*Thought sharing the path patterns kept the hook and CI in step, actually the
rule is what each does with the patterns, and that was written twice.*

`scripts/pr/feature-records.core.ts` exported both the patterns and
`checkFeatureRecords(base, head, run)`. The hook took six of the first and none
of the second.

## Detection failure causes

- **Unit tests:** every hook case used one app, so the two rules agreed on all of them.
- **Technical validation:** it reads the branch against its spec, not the pull request against the CI gate.

## Countermeasure

The hook calls `checkFeatureRecords` and prints its lines.

## Eradication

**Type:** structural impossibility (level 1). One function holds the rule, and
the hook has no condition of its own left to drift.

**Reference:** the commit adding this file.

```diff
-    if (codeFiles.length > 0 && !changed.some(isTechnicalReport)) {
-    if (siteFiles.length === 0 || changed.some(isVisualReport)) return PASS;
+    const missing = checkFeatureRecords('origin/main', comparedHead, (args) =>
+      world.run('git', args),
+    );
```

**Proof it can fail:** replayed on PR #546 as it opened (e645ccd71 against
a28304e8f), the hook now refuses with `apps/pragma changes 23 API file(s) and 0
site file(s), and this branch does not add or change, under
docs/features/pragma/ or docs/features/meta/`.

**Similar instances:** `grep -rn "from '../../pr/" scripts/hooks/checks` lists
the checks that import a CI module. This was the one that imported its parts
and rebuilt its rule.
