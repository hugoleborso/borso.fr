# Friction log of claude/screens-fit-safari-1798221087

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-25 18:07] `pragma-safari` called by absolute path from outside the worktree it printed a different database name (pragma_dev_1742152633, absent) than from inside it (pragma_dev_2317802384) (where: scripts/local-postgres.sh url pragma dev)
- [2026-12-25 18:17] `talos-safari` the container restarted in the middle of a browser run and every dev server was gone, the local database is recreated from the seed at each start so the long test data had to be filled again (where: audit run at 375x540, 18:16 UTC)
