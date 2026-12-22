---
date: 2026-12-17
introduced-at: conception
detected-at: ci
severity: medium
related-pr: '#509'
fix-commits: [self]
eradication-level: 1
eradication-paths: [infra/cdk/src/internal/migration-runner/schema-connection.ts, infra/cdk/src/internal/migration-runner/concurrency-retry.utils.ts, infra/cdk/src/internal/migration-runner/index.ts, infra/cdk/test/unit/migration-runner-clone.test.ts]
time-to-detect: weeks
tags: [dsql, cdk, preview, deploy, github-actions]
zone: infra/cdk/src/internal/migration-runner/index.ts
recurs: [a-merge-raced-its-own-preview-teardown]
---

# Two previews that kept restarting each other

## User impact

The operator's pull request #509 went red at 02:00 UTC on 2026-12-16 with no defect in it. Its preview came up only after a second run.

| | Seen | Expected |
| --- | --- | --- |
| `pragma-pr-509` schema, beside another preview | failed after 130 s with OC001 ([run 49696539710](https://github.com/hugoleborso/borso.fr/actions/runs/49696539710), measured) | created |
| `pragma-pr-510` schema, at the same time | created after 130 s ([run 49696699773](https://github.com/hugoleborso/borso.fr/actions/runs/49696699773), measured) | created in about a minute |
| `pragma-pr-509` schema, run again alone | created after 57 s (measured) | same |

## Causal chain

- The deploy job of PR #509 failed with `schema has been updated by another transaction (OC001)`.
  - The migration runner used up its five attempts between 01:57:30 and 01:59:40.
    - The preview of PR #510 ran its own migrations on the same `pragma-cluster` in exactly those seconds. Aurora DSQL aborts a schema change that loses a race with another one.
    - Each attempt began again from nothing.

      ```ts
      await runRetryingConcurrencyConflicts(async () => applyByRequestType[event.RequestType](sql)); // ❌ one lost statement replays the whole Create
      ```

      - A replayed `Create` drops the schema the first attempt built, then sends every migration and copied row again. That gives the other preview a new minute of schema changes to lose against. The restarts are inferred from the two timings. No session here could read the Lambda's log.

## Root cause of occurrence

*Thought the retry had to cover the request, because Create, Update and Delete are idempotent. Actually DSQL aborts one statement and applies nothing of it, so the statement is the unit to repeat.* (Method)

[`a-merge-raced-its-own-preview-teardown`](./a-merge-raced-its-own-preview-teardown.md) chose the wrapper and wrote the belief down: "Create, Update and Delete are idempotent, so running one again whole is safe." It is safe for a `Delete`, which is one short statement and was the case in front of it. Nobody priced a replayed `Create`.

## Detection failure causes

- **CI tests:** the handler test aborted one statement of a `Delete`, where replaying the request and replaying the statement look the same.
- **Earlier sweeps:** PR #216 row 03, PR #261 row 22 and PR #345 row 07 met the same code, each on a different path, and none compared the cost of the two retries.

## Countermeasure

The second run of the deploy job, alone on the cluster, passed.

## Eradication

**Type:** structural impossibility (level 1). The runner has no other connection than the one that repeats its own lost statement, so no code path can replay a request.

**Reference:** the commit adding this file (`fix-commits: [self]`).

```diff
-    await runRetryingConcurrencyConflicts(async () => applyByRequestType[event.RequestType](sql));
+    await applyByRequestType[event.RequestType](sql);
```

```diff
+    unsafe: async (query, parameters) =>
+      runRetryingConcurrencyConflicts(async () => sql.unsafe(query, parameters)),
```

A statement is tried eight times, from 100 ms to 6.4 s apart, about 12.7 s in all.

**Proof it can fail:** with the retry put back around the request, `migration-runner-clone.test.ts` failed on "repeats only the statement that lost a race, so two previews built at once both finish".

```text
AssertionError: expected 2 to be 1 // Object.is equality
```

Two real previews racing on DSQL were not run again. One statement that loses eight times still fails the deploy.

**Similar instances:** `grep -rn 'runRetryingConcurrencyConflicts' infra apps` finds only the runner.
