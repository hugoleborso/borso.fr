---
summary: 'Adding a hard delete makes every write that checks the row exists and then refers to it a race. Lock the row both writers meet, in the check, and list those writes before coding the delete: `grep` for the reads of its table.'
triggers:
  paths:
    - 'apps/*/api/src/**/*operations.service.ts'
    - 'apps/*/api/src/**/*.repository.ts'
---

# A new delete turns every existence check into a race

Before PR #473 a talos commitment could not disappear, so `relation.add`
checked its target with a plain read and inserted. The delete made that read
stale. The technical validator probed it in round 1: a `relation.add` to a
commitment and its `commitment.delete`, sent together, both answered 200, and
`/api/agent/lint` reported `broken-link` for the relation left behind
(`docs/features/talos/commitment-delete/validation/technical-validation-2026-12-08-1832.md`,
row E03).

The delete locked the commitment row with `FOR UPDATE`. The check read it
without a lock, so the two writers never met. The fix,
`countPagesWithSlugLockingCommitment` in
`apps/talos/api/src/memory/memory-positions.repository.ts`, reads the row
`FOR UPDATE` in the check too. On DSQL, which takes no locks, the same read
makes the two transactions conflict at commit (`40001`), and the batch
retries.

Before writing a delete, list every write that refers to the row:

```
grep -rn '<table or column name>' apps/<app>/api/src --include='*.repository.ts'
```

Each read that decides a later insert takes the same lock as the delete.
Prove each one with a held-lock test, as
[`a-race-test-must-prove-the-race-happened.md`](./a-race-test-must-prove-the-race-happened.md)
says.

The kaizen of PR #473 found the same gap in `todo.add`, which took a
`commitmentSlug` without checking that the commitment exists. It now reads the
commitment with the same lock and answers `commitment-not-found`.

PR #604 met it again in mois-des-darons. A member declared a task done at the
instant its author deleted it: the declaration answered 201 with 37 points, the
deletion 204, and the success pointed to no task. The declaration now locks the
task row first (`apps/mois-des-darons/api/src/successes/successes.service.ts`).
This entry existed and was not printed, because a script had written the
repository file
([dantotsu](../dantotsus/the-script-that-changed-files-no-trigger-saw.md)).

PR #478 found the same race in pragma, through an agent writing a test for a
restored rule. A fan amending a concert registration picked a song to hear,
and a member removed the registration during the save. The fan got 404, and
the song was still imported into the catalogue as an idea
(`apps/pragma/api/src/concert-registrations/concert-registrations.service.ts`).
The fix locks the registration first and imports nothing when it is gone. The
existing amendment test now checks the catalogue stays empty.
