---
status: open
found-in: 'fix/preview-orphan-schema'
right: 'AWS write: CloudFormation delete-stack on a preview stack, and a DSQL admin connection to pragma''s cluster'
---

# Free the two preview schemas pragma's cluster still holds

Pragma's DSQL cluster allows ten schemas. On 2026-11-30 it held two preview schemas that no live preview uses (measured with `APP=pragma scripts/db-read.sh "SELECT nspname FROM pg_namespace ORDER BY 1"` and `aws cloudformation list-stacks`):

- `pr_436`. No `pragma-pr-436` stack stands. Its failed Creates left it, because CDK's provider framework skips the Delete of a resource whose Create failed. The "Preview schema budget" step counts stacks, so it does not see this schema. See `docs/dantotsus/a-preview-that-failed-once-failed-on-every-push.md`.
- `pr_231`. The stack `pragma-pr-231` has been `DELETE_FAILED` since 2026-10-29 13:16 UTC. Its Schema resource failed to delete with `schema has been updated by another transaction (OC001)`. The budget step counts this stack, so it holds a slot.

Do them in this order, each with its own confirmation:

1. Retry the stuck stack. `aws cloudformation delete-stack --stack-name pragma-pr-231 --region eu-west-3`, then `aws cloudformation wait stack-delete-complete` on the same stack. The Delete calls the stack's migration runner again, which runs `DROP SCHEMA IF EXISTS "pr_231" CASCADE`. OC001 is a transient conflict, so a retry is expected to pass (inferred).
2. Drop the orphan. Connect to pragma's cluster as `admin` (a `Borso-Admin` session can sign the token with `aws dsql generate-db-connect-admin-auth-token`) and run `DROP SCHEMA IF EXISTS "pr_436" CASCADE`. Run nothing else on the cluster. Check first that PR #436 has no open preview: `aws cloudformation describe-stacks --stack-name pragma-pr-436` must say it does not exist.

## Done when

`APP=pragma scripts/db-read.sh "SELECT nspname FROM pg_namespace WHERE nspname LIKE 'pr\_%' ORDER BY 1"` lists only schemas whose `pragma-pr-<n>` stack stands, and `aws cloudformation describe-stacks --stack-name pragma-pr-231` says the stack does not exist.

## Progress

On 2026-12-01 (measured):

- Step 1 is done. After the operator's confirmation, a `Borso-Admin` session retried the delete of `pragma-pr-231`. It completed, `describe-stacks` says the stack does not exist, and `pr_231` is gone from `pg_namespace`.
- Step 2 is still open. The operator confirmed the drop, but the session could not connect. `psql` to pragma's cluster on port 5432 answered `Connection refused`, because a hosted session reaches no database port (`docs/knowledge/the-production-database-is-out-of-reach-of-a-hosted-session.md`). `pragma-pr-436` still does not exist. A local `Borso-Admin` session runs the drop.
- The cluster now holds `pr_362`, `pr_436` and `pr_446`. PRs #362 and #446 are open and their stacks stand.
