---
date: 2026-12-25
introduced-at: implementation
detected-at: local
severity: low
related-pr: none (the pattern predates the first Vitest config Stryker does not read, added by #580)
fix-commits: [self]
eradication-level: 2
eradication-paths: [scripts/mutate-changed.sh, scripts/mutate-changed.test.ts]
time-to-detect: hours
tags: [stryker, vitest, ci, mutation-testing]
zone: scripts/mutate-changed.sh
recurs: none (a-config-change-no-mutation-run-read is the opposite miss)
---

# The browser test config that ran every unit test

## User impact

#580 waited on its slowest mutation runner for a check that could not fail because of the change it was run for.

| | Seen | Expected |
| --- | --- | --- |
| Last CI run of #580, mutation 16 of 16 | 8 min 33 s, 7 min 44 s of it on 2,349 tests, close to the cap of 10 minutes | no sixteenth runner. The others took 3 min 21 s at most |
| The reviewer's local run | the same whole suite started after the survivors were printed, in a run of 23 minutes (friction log, 07:27) | the run ends with the survivors |

## Causal chain

- A runner played every unit test of Archipel with no mutant
  - Why? `mutate-changed.sh` saw a changed mutation setup, and a changed setup asks for a dry run of the application
    - Why? #580 added `vitest.browser.config.ts`, and the pattern took any Vitest config for one Stryker reads

      ```bash
      grep -E '(^|/)(stryker\.config\.js|vitest[^/]*\.config\.[cm]?[jt]s)$'
      ```

## Root cause of occurrence

*Thought every Vitest config of an application is read by its mutation run, actually Stryker reads the one its `configFile` names and what that one imports.* (Machine)

It was true of each config when the line was written. `apps/archipel/stryker.config.js` says `vitest: { configFile: 'vitest.mutation.config.ts' }`, and the browser config is named by no Stryker file.

## Detection failure causes

- **CI:** the job was green, and a needless run looks like a needed one.
- **PR #582:** Archipel's whole suite passed ten minutes there and got a runner of its own, which made room for the run without asking why it ran.

## Countermeasure

The pattern names the configs a mutation run reads: `vitest.config`, `vitest.mutation.config` and `vitest.timeout.config`.

## Eradication

**Type:** DevX check (level 2)

**Reference:** the commit adding this file.

```diff
-vitest[^/]*\.config
+vitest(\.mutation|\.timeout)?\.config
```

**Proof it can fail:** `mutate-changed.test.ts` › « runs nothing for the Vitest config of browser tests, which Stryker never reads » adds such a config and expects no call and one shard.

**Similar instances:** `ls apps/*/vitest*.config.ts packages/*/vitest*.config.ts` finds one browser config, Archipel's.
