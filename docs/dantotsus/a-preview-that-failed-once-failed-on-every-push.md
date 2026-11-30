---
date: 2026-11-30
introduced-at: conception
detected-at: ci
severity: high
related-pr: '#436'
fix-commits: [self]
eradication-level: 1
eradication-paths: [infra/cdk/src/internal/migration-runner/index.ts, infra/cdk/src/internal/migration-runner/leftover-schema.utils.ts, infra/cdk/src/internal/naming.utils.ts, infra/cdk/test/unit/helpers/migration-runner-mock.ts]
time-to-detect: hours
tags: [dsql, cdk, deploy, preview, migrations, pragma]
zone: infra/cdk/src/internal/migration-runner/index.ts
weak-point: gate-measures-nothing
recurs: none (a-table-dropped-while-its-index-was-still-building fixed the first failure; this is why the fix did not reach a pull request that had already failed once)
---

# A preview that failed once failed on every push

## User impact

The operator could not validate PR #436 on its preview, even after the fix for its first failure was merged into its branch.

| | Seen | Expected |
| --- | --- | --- |
| PR #436's pragma preview, after #439 was merged into its branch | `App/Db/Schema` fails with `column "song_id" does not exist` and the stack rolls back (run 46381501459, 2026-11-30 08:30 UTC, measured by the operator) | The preview deploys, as PR #439's own fresh preview `pragma-pr-439` did |
| Each earlier failed try of #436 | Four failures with the same message (measured by the operator) | A failed try leaves nothing the next try trips on |

## Causal chain

- The fifth deploy of #436's preview failed with `column "song_id" does not exist`.
  - Why? The Create found the schema `pr_436` already there, half built. Its `sketch_lane` table had been rebuilt by 0027 without `song_id`.
    - Why was it there? Each failed Create left it. The stack's rollback showed `App/Db/Schema` as `DELETE_COMPLETE`, but the onEvent Lambda ran for about 41 ms (measured by the operator), too short to drop a schema.
      - Why? CDK's provider framework answers a failed Create with the physical id `AWSCDK::CustomResourceProviderFramework::CREATE_FAILED`, and acknowledges the Delete of that id without calling the handler (read in `aws-cdk-lib@2.276.0`, `custom-resources/lib/provider-framework/runtime/cfn-response.js`, `safeHandler`).
  - Why did a half-built schema fail? The Create replayed 0026 on top of it. `CREATE TABLE IF NOT EXISTS "sketch_lane"` was skipped because the table existed, so the next statement indexed a column the table no longer had.
    - Why did the Create build on top of what it found? The handler mapped Create to the same idempotent function as Update:

```ts
const applyByRequestType = {
  Create: async (sql: postgres.Sql) => provisionSchema(sql, props, undefined, indexBuildDeadline),
  Update: async (sql: postgres.Sql) =>
    provisionSchema(sql, props, event.OldResourceProperties, indexBuildDeadline),
  Delete: async (sql: postgres.Sql) => deprovisionSchema(sql, props),
} as const;
```

## Root cause of occurrence

*Thought a failed Create is rolled back by a Delete that reaches the handler, so every Create starts from an empty schema. Actually CDK's provider framework swallows the Delete of a resource whose Create failed, so the next Create finds whatever the failed one built.*

`aws-cdk-lib@2.276.0`, `custom-resources/lib/provider-framework/runtime/cfn-response.js`, read this session:

```js
if(event.RequestType==="Delete"&&event.PhysicalResourceId===exports.CREATE_FAILED_PHYSICAL_ID_MARKER){
  (0,util_1.log)("ignoring DELETE event caused by a failed CREATE event"),await submitResponse("SUCCESS",event);return}
...
if(event.RequestType==="Create")(0,util_1.log)("CREATE failed, responding with a marker physical resource id so that the subsequent DELETE will be ignored"),
  event.PhysicalResourceId=exports.CREATE_FAILED_PHYSICAL_ID_MARKER;
```

Had the runner's author known it, Create would have dropped the leftover first. Idempotence alone is not enough: replaying a migration over a schema that a later migration already reshaped is not a no-op.

## Detection failure causes

- **Typing and lint:** nothing in a type says what state a Create may find. The `CfnEvent` type admits a Create with no history.
- **Unit tests:** the fake `sql` held no tables, so a Create always began on an empty schema. No test could put a leftover in front of one. That is why #439's tests passed while #436 kept failing.
- **CI:** every preview of a fresh pull request deploys from nothing. Only a second try of a failed first deploy meets a leftover, and #439's own preview was a first try.
- **Monitoring:** the leftover is invisible to the "Preview schema budget" step, which counts stacks, not schemas. On 2026-11-30 pragma's cluster held `pr_436` with no `pragma-pr-436` stack standing (`pg_namespace` through `scripts/db-read.sh`, and `aws cloudformation list-stacks`, measured).

## Countermeasure

A Create of any schema but `prod` first settles the index builds still running in it, then runs `DROP SCHEMA IF EXISTS … CASCADE`, then builds it from empty. This holds whether the preview clones production or starts empty. Update never drops. The schema named `prod` never drops.

Verified with the fake `sql`, which now refuses an index on a column a leftover table lacks. With the drop disabled, the three leftover tests fail with `column "song_id" does not exist`, the message #436 saw. With it, they pass (measured).

The alternative was to make the provider's Delete run after a failed Create. That needs a vendor patch to `aws-cdk-lib` or a provider of our own, because the marker is set inside the framework's runtime, and it still fails open: a Lambda timeout, an OC001 abort or a Delete that fails leaves the same leftover. Dropping at the start of the next Create holds whatever ended the previous one. It costs one `sys.jobs` read and one `DROP SCHEMA` per preview Create.

## Eradication

**Type:** structural impossibility (level 1). No Create of a preview schema can build on what an earlier Create left, because its first statement drops that schema. Production cannot reach the drop. Its schema name is `PRODUCTION_SCHEMA_NAME`, which `dsqlSchemaName` returns for the prod stage, and the runner refuses that name. Every app builds its schema through `PreviewableApp`, `DsqlSchema` and `dsqlSchemaName`, and only CloudFormation calls the runner (`grep -rn "new PreviewableApp" apps/*/cdk/lib` and `grep -rln migration-runner/index`, read).

**Reference:** the commit adding this file.

```diff
+async function createSchema(sql, props, indexBuildDeadline) {
+  await dropLeftoverOfFailedCreate(sql, props, indexBuildDeadline);
+  await provisionSchema(sql, props, undefined, indexBuildDeadline);
+}
 const applyByRequestType = {
-  Create: async (sql) => provisionSchema(sql, props, undefined, indexBuildDeadline),
+  Create: async (sql) => createSchema(sql, props, indexBuildDeadline),
```

**Proof it can fail:** with `shouldDropLeftoverBeforeCreate` planted to never drop, the runner suites reported three failures, among them `× drops the leftover of a preview that clones nothing, as banana-rush and skull-king previews do`, each with `Error: column "song_id" does not exist`. Planted to always drop, they reported `× never drops the production schema, even if a clone source were set on it` and `× Create: keeps the production schema and skips the migrations it already recorded`. Reverted, all 45 cases pass.

**Similar instances:** `grep -l 'database:' apps/*/cdk/lib/stack.ts` lists every app with a schema. All of them now get the drop on a preview Create, whether they clone (pragma, last-loop-lepin) or not (banana-rush, borsouvertures, skull-king). talos deploys only `prod`. The leftovers already in the cluster, `pr_436` and the schema of the `DELETE_FAILED` stack `pragma-pr-231`, are in `docs/operator-backlog/pragma-leftover-preview-schemas.md`.
