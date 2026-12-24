---
date: 2026-12-24
introduced-at: implementation
detected-at: ci
severity: medium
related-pr: '#572'
fix-commits: [self]
eradication-level: 2
eradication-paths: [stryker-zero-test-guard.js, stryker.shared.js]
time-to-detect: minutes (the first full-suite run on main)
tags: [stryker, vitest, mutation-testing, ci, vendor-quirk]
zone: apps/talos/vitest.mutation.config.ts
weak-point: gate-measures-nothing
recurs: [a-config-change-no-mutation-run-read, vitest-5-ran-no-test-against-any-mutant]
---

# The dry run that passed on 41 tests of 1,374

## User impact

`main` went red after PR #572, and every session that started then was told to fix it first. The mutation gate of two applications measured almost nothing.

| | Seen | Expected |
| --- | --- | --- |
| Talos, `full-suite` [run 51492959127](https://github.com/hugoleborso/borso.fr/actions/runs/51492959127) | 41 tests in the dry run, score 4.31 | 1,374 tests, score 100, as on run 51477574105 |
| Pragma, same run | 176 tests, score 3.94 | 3,970 tests, as on run 51477574105 |

## Causal chain

- Talos scored 4.31, with nearly every mutant `NoCoverage`.
  - Why? The dry run executed 41 tests.
    - Why? The other suites failed to load, with `Cannot find module '/@fs/home/user/borso.fr/packages/shared/build/jsdom-missing-apis.setup.js'` (reproduced by running Vitest inside the kept sandbox).
      - Why? Stryker copies the application under `/tmp`, and Vite refuses to serve a file outside its root.
        - Why was such a file asked for? PR #572 added this line to the mutation config of Pragma and Talos:

          ```ts
          setupFiles: ['@borso/shared/build/jsdom-missing-apis'], // ← resolves outside the sandbox
          ```

          - Why? On PR #558 a Talos test passed under Vitest and failed under Stryker, which loaded no jsdom stand-ins (friction log, 23 December 17:26).

## Root cause of occurrence

*Thought a setup file named by its package loads wherever `node_modules` resolves, actually Vite serves only files under its root, and Stryker moves the root.* (Material)

The same config passes 152 files and 1,374 tests when Vitest runs in `apps/talos`, so nothing local contradicted the belief.

## Detection failure causes

- **CI on the pull request:** it did dry-run both applications, because their mutation config had changed. Its log reads "Initial test run succeeded. Ran 41 tests" for Talos and "Ran 176 tests" for Pragma. `@stryker-mutator/vitest-runner` collects the tests of each file, and a file that failed to load has none, so the failure leaves no trace.
- **The zero-test guard:** it looks for a `Survived` mutant whose tests did not run. Here the mutants were `NoCoverage`.

## Countermeasure

`server: { fs: { strict: false } }` in the mutation config of both applications. Pragma and Talos run their related tests again in the sandbox.

## Eradication

**Type:** DevX check (level 2). The runner every workspace uses fails its dry run when a suite failed to load, and the pull request that changes a mutation config already runs that dry run.

**Reference:** the commit adding this file.

```diff
-    plugins: ['@stryker-mutator/vitest-runner', ZERO_TEST_GUARD_PLUGIN],
+    plugins: [ZERO_TEST_GUARD_PLUGIN],
```

```diff
+  { kind: 'TestRunner', name: 'vitest', factory: createEverySuiteLoadsRunner },
```

**Proof it can fail:** with the countermeasure taken out of Talos, `stryker run --dryRunOnly --mutate api/src/agent/agent-token.core.ts` exited 1:

```text
2 suite(s) failed to load, and Stryker drops them without a word. […] First: api/src/development-server.core.test.ts: Cannot find module '/@fs/home/user/borso.fr/packages/shared/build/jsdom-missing-apis.setup.js'
```

**Similar instances:** `grep -n setupFiles apps/*/vitest.mutation.config.ts` finds two more, in borso.fr and Borsouvertures, both inside their own folder. All 12 workspaces were then dry-run whole under the new check and passed, Talos with 1,374 tests and Pragma with 3,970, so no other suite was being dropped.
