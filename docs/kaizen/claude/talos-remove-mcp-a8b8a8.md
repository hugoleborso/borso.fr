# Friction log of claude/talos-remove-mcp-a8b8a8

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-22 00:49] `main` after talos dropped its connector, 4 modules of packages/shared/account-handling are imported by pragma alone and the gate is red, while the task forbids touching apps/pragma (where: scripts/quality/check-shared-package-admission.ts)
- [2026-12-22 01:12] `visual-validator` the visual-validator definition asks to run this script after each screenshot; the shell answered No such file or directory (where: scripts/browser/broken-images.sh)
- [2026-12-22 01:12] `visual-validator` run from the validator's worktree as the brief asks, it printed a URL under screenshots/worktree-agent-aa4fb672a92b8fd1c, not under the session branch claude/talos-remove-mcp-a8b8a8 (where: scripts/pr/publish-screenshots.sh --url)
- [2026-12-22 01:12] `visual-validator` a screenshot one second after the sign-in button was found in the DOM showed only the splash coin on black (where: agent-browser screenshot http://localhost:5180/login)
- [2026-12-22 01:13] `technical-validator` 3 mutants survived in account-handling.adapter.ts (drizzleAdapter options at lines 60-62) while vitest --coverage on the same file reported 100% (where: scripts/mutate-changed.sh a28304e8 packages/shared)
- [2026-12-22 01:13] `technical-validator` wrote 0000_melodic_karma.sql and a meta/ folder beside the hand-numbered migrations, on a tree with no schema change (where: pnpm --filter @borso-app/pragma run db:generate)
- [2026-12-22 01:13] `technical-validator` pnpm install ran several times at once and printed Failed to create bin ... ENOENT (where: PreToolUse hook, five parallel Bash calls after git reset)
