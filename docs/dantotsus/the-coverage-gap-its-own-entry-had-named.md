---
date: 2026-12-24
introduced-at: self-validation
detected-at: ci
severity: low
related-pr: '#573'
fix-commits: [self]
eradication-level: 2
eradication-paths: [.husky/pre-push]
time-to-detect: one CI run
tags: [coverage, vitest, pre-push, gates, ci, meta]
zone: .husky/pre-push
recurs: [the-coverage-gate-a-wrong-comment-kept-in-ci]
---

# The coverage gap its own entry had named

## User impact

The operator saw nothing. PR #573 went red a second time, on a file its push hook had just tested.

| | Seen | Expected |
| --- | --- | --- |
| Push of `39d736dbd` | accepted | refused on `firings.core.ts` |
| CI, `build` job, [run 51505851457](https://github.com/hugoleborso/borso.fr/actions/runs/51505851457) | red, branches at 92.85 %, and none of the later steps ran | green |

The session then ran 14 of the skipped checks by hand.

## Causal chain

- CI refused `scripts/hooks/firings.core.ts` for coverage.
  - Why? The rewrite that killed six mutants added a comparison by name, and no test had two hooks at the same count.
    - Why did the push pass? `.husky/pre-push` ran the changed tests of `scripts/` without `--coverage`:

      ```sh
      start_gate tooling pnpm exec vitest run --changed "$push_base" # ← no coverage
      ```

      - Why? The entry of PR #238 added the flag for the applications. It listed this run and the two infra ones as similar, and left them under *Proposed*.

## Root cause of occurrence

*Thought coverage cannot be read from a changed-only run, actually Vitest measures only the changed files when given both flags.* (Method)

The entry of PR #238 had disproved it, and `docs/standards/10-testing.md` went on teaching it: "coverage runs in CI, because a per-file threshold cannot be read off a changed-only selection."

## Detection failure causes

- **Local validation:** the session ran the mutation gate on the rewrite, which reached 100, and no coverage.
- **Push:** the hook ran the right tests and did not ask what they covered.
- **The earlier sweep:** a gap written under *Proposed* has no reader. The template has since lost that section.

## Countermeasure

PR #573 added the missing case, two hooks that never fired.

## Eradication

**Type:** DevX check (level 2). Every Vitest run of the push hook carries the coverage gate, `scripts/`, `infra/cdk` and `infra/shared` included. The standard now says so.

**Reference:** the commit adding this file.

```diff
-  start_gate tooling pnpm exec vitest run --changed "$push_base"
+  start_gate tooling pnpm exec vitest run --changed "$push_base" --coverage
```

**Proof it can fail:** with the test file of `39d736dbd` put back, the old command exited 0 and the new one exited 1:

```text
ERROR: Coverage for branches (92.85%) does not meet global threshold (100%) for scripts/hooks/firings.core.ts
```

It took 6.0 s against 5.4 s (measured, one run each).

**Similar instances:** `grep -n "vitest run" .husky/pre-push` shows no run left without the flag.

| Way | Run | Result |
| --- | --- | --- |
| A run carries the flag where no threshold reads it, in [Pre-push: 519 s of computing for the tests of one Pragma change instead of 388 s](./the-coverage-counted-where-no-threshold-reads.md) | `test:core --changed <base> --coverage` on `ec6bb55bd` | passes |
