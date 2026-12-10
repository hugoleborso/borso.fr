# A preview deploys on the try after a failed first deploy

A pull request whose first preview deploy failed must deploy on its next push. Before this change it failed again with the same error on every push, because the failed try left a half-built database schema behind and the next try built on top of it.

The change is for whoever opens a pull request on a full-stack app with a preview, whether its preview clones production (pragma, last-loop-lepin) or starts empty (banana-rush, borsouvertures, skull-king). Find them with `grep -l 'database:' apps/*/cdk/lib/stack.ts`. Nothing changes for production.

## Evidence

- PR #436's pragma preview failed four times with `column "song_id" does not exist`. After #439 was merged into its branch, it failed once more with the same message at `App/Db/Schema` (run 46381501459, 2026-11-30 08:30 UTC). PR #439's own fresh preview deployed (measured by the operator).
- CDK's provider framework answers a failed Create with the physical id `AWSCDK::CustomResourceProviderFramework::CREATE_FAILED`, and acknowledges the Delete of that id without calling the handler (`aws-cdk-lib@2.276.0`, `custom-resources/lib/provider-framework/runtime/cfn-response.js`, `safeHandler`, read). So a failed Create never drops the schema it began.
- pragma's cluster still holds `pr_436`, while no `pragma-pr-436` stack stands (`pg_namespace` through `scripts/db-read.sh` and `aws cloudformation list-stacks`, measured 2026-11-30).
- Every app's schema name comes from `dsqlSchemaName`, through `PreviewableApp` and `DsqlSchema`, and the prod stage always gets `prod` (`grep -rn "new PreviewableApp" apps/*/cdk/lib`, read). Only CloudFormation calls the runner (`grep -rln migration-runner/index`, read).

## Assertions

1. A Create of any schema but `prod` settles the index builds still running in that schema, drops the schema, then builds it from empty. A leftover holding a table that a later migration rebuilt without a column a replayed migration indexes now deploys, for a preview that clones production and for one that clones nothing (unit tests on the fake `sql`).
2. A Create of a schema that does not exist yet still deploys. The drop is `IF EXISTS`.
3. An Update never drops the schema.
4. A Create of the schema named `prod` never drops it, with or without a clone source, and keeps the migrations it recorded. The name is `PRODUCTION_SCHEMA_NAME`, one constant that the naming function and the runner both read.

## Out of scope

- Dropping the leftover schemas that exist today. That needs a write to the cluster, which no session holds. It is in `docs/operator-backlog/pragma-leftover-preview-schemas.md`.
- A teardown step that drops the schema of a pull request closed while its last Create had failed. The operator declined it on 2026-11-30.
- Making the provider run Delete after a failed Create. Weighed in the Dantotsu and rejected there.
