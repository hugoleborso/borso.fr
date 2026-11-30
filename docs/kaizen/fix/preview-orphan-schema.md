# Friction log of fix/preview-orphan-schema

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-11-30 12:17] `orphan-schema` aws lambda invoke failed with 'Unknown options: --cli-binary-format' on aws-cli/1.46.3, the CLI this sandbox has (where: scripts/database/db-read.ts:92)
- [2026-11-30 12:17] `orphan-schema` the reader saw prod, public and system schemas only; pg_namespace listed pr_231, pr_362 and pr_436 (where: APP=pragma scripts/db-read.sh information_schema.schemata)
- [2026-11-30 12:17] `orphan-schema` the worktree guard refused the command as too complex to verify, with no git in the command (where: Bash python3 heredoc editing infra/cdk/test/unit/helpers/migration-runner-mock.ts)
- [2026-11-30 12:17] `orphan-schema` no node_modules; pnpm install was needed before any gate or framework source read (where: fresh worktree .claude/worktrees/agent-a7bd35389df2f4373)
- [2026-11-30 12:12] `hook:no-prettier` ran Prettier in a repository that formats with oxfmt (where: Bash sed -i '311,313d' infra/cdk/test/unit/migration-runner-clone.test.ts && sed -i "311i\\ \\ describe('the schema a failed Create left behind', () => {" infra/cdk/test/unit/migration-runner-clone.test.ts)
- [2026-11-30 12:30] `technical-validator` every pnpm call prints WARN Unsupported engine wanted node>=24, current v22.23.5 (where: pnpm exec oxlint / pnpm --filter @borso/infra exec vitest)
