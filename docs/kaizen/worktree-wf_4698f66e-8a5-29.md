# Friction log of worktree-wf_4698f66e-8a5-29

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-31 12:00] `database-after-deploy` POST /mcp of Pragma answered 400 with refusal.reason unexplained 131 times out of 448 in 7 days (where: CloudWatch /aws/lambda/pragma-prod-api, 24 to 31 December)
- [2026-12-31 12:00] `database-after-deploy` a session that ran pnpm exec vitest for one application waited more than 20 minutes at a load of 50 on 4 processors (where: apps/pragma, vitest run --project back-e2e)
- [2026-12-31 12:00] `database-after-deploy` a plain postgres.js 3.4.9 transaction whose connection the database closes ended the process with Cannot read properties of null (reading 'write') (where: node_modules/postgres/src/connection.js)
