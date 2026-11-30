# Friction log of fix/migration-runner-index-race

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-11-30 07:51] `migration-race` CloudFormation showed only 'column "song_id" does not exist'; the runner's log group was already deleted by the rollback, so the failing statement could not be read (where: gh run view 46280335009 --log-failed)
- [2026-11-30 07:51] `migration-race` HTTP 403, GraphQL is not available from this session; had to list runs through gh api REST (where: gh pr view 430 --json statusCheckRollup)
- [2026-11-30 07:51] `migration-race` the worktree guard refused the command as too complex to verify; nothing in it ran (where: Bash: python3 heredoc editing infra/cdk/test/unit/helpers/migration-runner-mock.ts)
- [2026-11-30 07:51] `migration-race` printed 'node_modules/.bin/tsx is missing' in a fresh worktree until pnpm install ran (where: scripts/reports.sh blueprints)
- [2026-11-30 08:06] `migration-race` worktree guard refused the whole command because it named git; split into separate calls (where: Bash: vitest + knip + git status in one command)
- [2026-11-30 08:09] `technical-validator` WARN Unsupported engine: wanted node >=24, current v22.23.5 in the validator sandbox (where: pnpm --filter @borso/infra exec vitest)
