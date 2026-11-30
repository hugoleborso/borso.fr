---
status: open
found-in: 'the pull request that moved AI-Dev-ReadOnly policies into infra/shared'
right: 'shared-deploy dispatch, then IAM write as Borso-Admin'
---

# Retire the hand-made policies of AI-Dev-ReadOnly

The `borso-shared` stack now owns the policies of `AI-Dev-ReadOnly`
(`infra/shared/lib/agent-read-only-user.ts`). It creates them under new names,
so the deploy never overwrites the hand-made ones and a rollback cannot delete
them. Until the hand-made ones go, the old managed policy keeps denying
`lambda:Invoke*` on every reader it does not list, skull-king's among them.

1. The operator dispatches `shared-deploy` after the merge.
2. A `Borso-Admin` session checks the three new policies are on the user:
   `iam list-user-policies` and `iam list-attached-user-policies --user-name AI-Dev-ReadOnly`.
3. With a separate confirmation each, it deletes:
   - the inline `Explicit-write-deny` (`iam delete-user-policy`);
   - the inline `Screenshots-publish` (`iam delete-user-policy`);
   - the managed `AI-Dev-ReadOnly-prod-agent-readers`, detached
     (`iam detach-user-policy`), then deleted with its versions
     (`iam delete-policy-version`, `iam delete-policy`).

   Any other inline policy the listing shows was never documented. Name it to
   the operator before touching it.

## Done when

- `iam list-user-policies` shows only `AI-Dev-ReadOnly-write-deny` and
  `AI-Dev-ReadOnly-screenshots-publish`, and the attached policies are
  `ReadOnlyAccess`, `ViewOnlyAccess` and `AI-Dev-ReadOnly-agent-readers`.
- From a read-only session, `APP=skull-king scripts/db-read.sh "SELECT 1"`
  returns one row; it was refused on 2026-11-30 (measured).
- The screenshot probe of `docs/aws-setup.md` §12.6 still uploads under
  `screenshots/` and is refused elsewhere.
