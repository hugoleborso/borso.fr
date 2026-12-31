---
status: done
closed: 2026-12-20
found-in: 'fix/preview-orphan-schema'
right: 'AWS write: CloudFormation delete-stack on a preview stack, and a DSQL admin connection to pragma''s cluster'
---

# Free the two preview schemas pragma's cluster still holds

Pragma's DSQL cluster allows ten schemas. On 2026-11-30 it held two preview schemas that no live preview uses (measured with `APP=pragma scripts/db-read.sh <mark> "SELECT nspname FROM pg_namespace ORDER BY 1"` and `aws cloudformation list-stacks`):

- `pr_436`. No `pragma-pr-436` stack stands. Its failed Creates left it, because CDK's provider framework skips the Delete of a resource whose Create failed. The "Preview schema budget" step counts stacks, so it does not see this schema. See `docs/dantotsus/a-preview-that-failed-once-failed-on-every-push.md`.
- `pr_231`. The stack `pragma-pr-231` has been `DELETE_FAILED` since 2026-10-29 13:16 UTC. Its Schema resource failed to delete with `schema has been updated by another transaction (OC001)`. The budget step counts this stack, so it holds a slot.

Do them in this order, each with its own confirmation:

1. Retry the stuck stack. `aws cloudformation delete-stack --stack-name pragma-pr-231 --region eu-west-3`, then `aws cloudformation wait stack-delete-complete` on the same stack. The Delete calls the stack's migration runner again, which runs `DROP SCHEMA IF EXISTS "pr_231" CASCADE`. OC001 is a transient conflict, so a retry is expected to pass (inferred).
2. Drop the orphan. Connect to pragma's cluster as `admin` (a `Borso-Admin` session can sign the token with `aws dsql generate-db-connect-admin-auth-token`) and run `DROP SCHEMA IF EXISTS "pr_436" CASCADE`. Run nothing else on the cluster. Check first that PR #436 has no open preview: `aws cloudformation describe-stacks --stack-name pragma-pr-436` must say it does not exist.

## Done when

`APP=pragma scripts/db-read.sh <mark> "SELECT nspname FROM pg_namespace WHERE nspname LIKE 'pr\_%' ORDER BY 1"` lists only schemas whose `pragma-pr-<n>` stack stands, and `aws cloudformation describe-stacks --stack-name pragma-pr-231` says the stack does not exist.

## Progress

On 2026-12-01 (measured):

- Step 1 is done. After the operator's confirmation, a `Borso-Admin` session retried the delete of `pragma-pr-231`. It completed, `describe-stacks` says the stack does not exist, and `pr_231` is gone from `pg_namespace`.
- Step 2 is still open. The operator confirmed the drop, but the session could not connect. `psql` to pragma's cluster on port 5432 answered `Connection refused`, because a hosted session reaches no database port (`docs/knowledge/the-production-database-is-out-of-reach-of-a-hosted-session.md`). `pragma-pr-436` still does not exist. A local `Borso-Admin` session runs the drop.
- The cluster now holds `pr_362`, `pr_436` and `pr_446`. PRs #362 and #446 are open and their stacks stand.

## 2026-12-20: `pr_532` joins

The teardown of PR #532 left `pragma-pr-532` in `DELETE_FAILED` since
2026-12-20 09:13 UTC. Its Schema resource failed with `transaction row limit
exceeded` from one `DROP SCHEMA "pr_532" CASCADE` (measured, `preview` run
50605548411 and `aws cloudformation describe-stacks`). `cleanup-orphans` lists
only healthy stacks, so it never retries it. A retry alone fails again: the
stack's own runner still holds the one-statement drop, and the per-table drop
ships only in stacks deployed after `docs/dantotsus/a-preview-teardown-that-dropped-every-table-at-once.md`
merges (inferred).

3. `aws cloudformation delete-stack --stack-name pragma-pr-532 --region eu-west-3 --retain-resources AppDbSchemaE757C77A`, then `aws cloudformation wait stack-delete-complete` on it.
4. From a local `Borso-Admin` session connected to pragma's cluster as `admin`, run one `DROP TABLE IF EXISTS "pr_532"."<table>"` per row of `SELECT table_name FROM information_schema.tables WHERE table_schema = 'pr_532'`, then `DROP SCHEMA IF EXISTS "pr_532" CASCADE`, and drop the roles `api_pr_532` and `ai_reader_pr_532` if they exist (`database-role.utils.ts` names them). Run it with step 2.

On 2026-12-20 (measured): step 3 is done. After the operator's confirmation, a `Borso-Admin` session deleted `pragma-pr-532` keeping `AppDbSchemaE757C77A`; `describe-stacks` says the stack does not exist. Step 4 and step 2 still need a local `Borso-Admin` session.

## Evidence

On 2026-12-20, a `Borso-Admin` cloud session could not reach port 5432 (`Connection refused`), so after the operator's confirmation for each schema it invoked `pragma-prod-AppDbMigrationRunner05F80CA0-mwO6q0MvjttY`, the one runner deployed after the per-table drop merged, once per schema with a hand-written `Delete` event naming `pr_532` (roles `api_pr_532`, `ai_reader_pr_532`), then `pr_436`. Each answered without a function error. Afterwards (measured with `APP=pragma scripts/db-read.sh`):

- `pg_namespace` lists `pr_362`, `pr_521` and `prod`; PRs #362 and #521 are open and their stacks stand.
- No role ends in `pr_532` or `pr_436`.
- `prod` still holds 5 members.
