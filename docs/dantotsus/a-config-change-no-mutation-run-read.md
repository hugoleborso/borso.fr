---
date: 2026-11-30
introduced-at: implementation
detected-at: ci
severity: medium
related-pr: '#430'
fix-commits: [self]
eradication-level: 4
eradication-paths: [scripts/mutate-changed.sh, scripts/mutate-changed.test.ts, apps/borso-fr/vitest.mutation.config.ts, apps/borso-fr/stryker.config.js]
time-to-detect: one push to main, then two days red
tags: [stryker, mutation, vitest, sandbox, ci, gates]
zone: apps/borso-fr/vitest.config.ts
recurs: [a-mutation-config-a-workspace-file-overruled]
---

# A config change no mutation run read

## User impact

The operator relies on `full-suite` to say whether `main` still kills every mutant. From 44b40bf3c (PR #430, 2026-11-29) on, its borso-fr job could not start, so borso-fr's 953 mutants went unmeasured on six pushes in a row (measured from the workflow's runs list).

| | Seen | Expected |
| --- | --- | --- |
| `app (borso-fr)` on main, job 141753756324 | `vitest.config.ts:2:29: ERROR: Could not resolve "../../scripts/vitest-coverage-gate"`, then exit 1 before the dry run | a mutation score of 100 |
| `scripts/mutate-changed.sh origin/main` on PR #430 | `no gated file changed`, nothing ran | the borso-fr run failing on the pull request |

## Causal chain

- `full-suite`'s borso-fr Stryker run died while building its Vitest config (measured in the job log, and reproduced locally on 2026-11-30 with the workflow's command).
  - Esbuild could not find `../../scripts/vitest-coverage-gate` from the sandbox. Stryker copies only the folder it starts in, `apps/borso-fr`, to `/tmp/borso-stryker-…/sandbox-…`, so two levels up from there holds no `scripts/`.
    - Stryker loaded `apps/borso-fr/vitest.config.ts`. borso-fr was the one app whose `stryker.config.js` named no `vitest.configFile`, so Stryker fell back to the app's main config.
      - PR #430 moved every coverage block into one shared helper and made each `vitest.config.ts` import it from the repository root:

        ```ts
        import { defineConfig } from 'vitest/config';
        import { coverageGate } from '../../scripts/vitest-coverage-gate'; // ❌ outside the sandbox
        ```

        The six other apps were safe by accident. Their Stryker runs read a `vitest.mutation.config.ts` that imports nothing outside the app.

## Root cause of occurrence

*Thought a workspace's `vitest.config.ts` runs from the repository, as every other tool runs it, actually Stryker runs it from a copy of the workspace folder alone, where any `../../` import resolves to nothing.*

Stryker 9.6.1's project reader lists the files to copy from the current folder only (`node_modules/@stryker-mutator/core/dist/src/fs/project-reader.js`, read this session):

```js
const files = await crawlDir(process.cwd());
```

`a-mutation-config-a-workspace-file-overruled.md` met the same fact in August through a `globalSetup` path. Its countermeasure gave the full-stack apps a `vitest.mutation.config.ts`, and it noted that borso-fr's main config was its mutation config. Nothing kept that config free of outside imports.

## Detection failure causes

- **Typing and lint:** the import is valid from the real checkout, which is the only place `tsc` and oxlint look.
- **Local validation:** pre-push runs no mutation since 2026-10-29 (`.husky/pre-push:330`).
- **CI on the pull request:** `scripts/mutate-changed.sh` started Stryker only for a changed `.core`, `.utils` or `.adapter` file or its test. PR #430 changed configs and no gated borso-fr file, so the `mutation` job ran nothing for borso-fr.
- **Review:** the diff showed eleven configs gaining the same import line. The sandbox is invisible in the diff.
- **Monitoring:** `full-suite` went red on the first push after the merge and its `report-failure` job commented on the commit. Five more pushes landed on a red `main` before this fix.

## Countermeasure

`apps/borso-fr/vitest.mutation.config.ts` holds one `pure` project over the app's `.core`, `.utils` and `.adapter` tests, the shape the six other apps use, and `apps/borso-fr/stryker.config.js` names it. Verified on 2026-11-30, Node 22: `pnpm --filter "@borso-app/borso-fr" exec stryker run --incremental --incrementalFile reports/mutation/incremental.json` ran 344 tests in the dry run and ended `Final mutation score of 100.00`, exit 0.

## Eradication

**Type:** detection (level 4)

**Reference:** the commit adding this file.

`scripts/mutate-changed.sh` now dry-runs any workspace whose mutation setup the branch changed, unless a real run already covers it. The setup is the workspace's `stryker.config.js` and `vitest*.config.*`. A change to `stryker.shared.js` or `stryker-zero-test-guard.js` reaches every workspace. The `mutation` job in `ci.yml` calls the script on every pull request, so a config that breaks Stryker's sandbox now fails the pull request that wrote it.

```diff
+for workspace in $(echo "$setup_workspaces" | sed '/^$/d' | sort -u); do
+  if printf '%s\n' "${mutated_workspaces[@]}" | grep -qxF "$workspace"; then continue; fi
+  run_mutation "$workspace: dry run, its mutation setup changed" \
+    pnpm --dir "$workspace" exec stryker run --dryRunOnly
+done
```

A dry run builds the sandbox and runs every test once, so it fails on any setup that cannot run, whatever the cause. A narrower structural rule, such as forbidding `../` in a mutation config, would miss the next way a config breaks.

**Proof it can fail:** with the `configFile` line removed from `apps/borso-fr/stryker.config.js` again, `scripts/mutate-changed.sh origin/main apps/borso-fr` exited 1:

```
[mutate-changed] apps/borso-fr: dry run, its mutation setup changed
vitest.config.ts:2:29: ERROR: Could not resolve "../../scripts/vitest-coverage-gate"
[mutate-changed] mutation failed for: apps/borso-fr: dry run, its mutation setup changed
```

With the line back, the same command ran 344 tests and exited 0. `scripts/mutate-changed.test.ts` drives the script on a fixture repository with a stand-in `pnpm`, so CI runs the new path and its failure on every push. With the dry-run loop emptied, four of its five tests failed.

**Similar instances:** `grep -L configFile apps/*/stryker.config.js infra/cdk/stryker.config.js packages/*/stryker.config.js` now prints nothing. The root `stryker.config.js` reads the root `vitest.config.ts`, whose `./scripts/vitest-coverage-gate` import stays inside the repository-root sandbox.
