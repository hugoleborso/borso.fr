# Friction log of worktree-wf_5ff47bc6-03f-2

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-31 17:19] `database-after-deploy` a statement read with .cursor() inside a transaction gave its refusal to the author alone: ten calls of ten answered and 0 rows of 10 were kept; .readable() ended the process, .writable() gave no answer after 60 s (where: packages/shared/persistence/database/closed-connection.adapter.ts, watchingItsStatements)
