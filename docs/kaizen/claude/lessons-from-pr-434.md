# Friction log of claude/lessons-from-pr-434

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-11-30 21:26] `hook:subagent-no-staging` a subagent ran a git command that writes the shared index (where: Bash scripts/kaizen.sh balance c0e72afcd720810086f46ad50bcaf06a10af56d8; S=/tmp/claude-0/-home-user-borso-fr/d1ad0afb-0f57-54a0-b513-91e99657ec6f/scratchpad/technical-validator/renameprobe; rm -rf $S; mkdi)
- [2026-11-30 21:42] `technical-validator` run directly, ERR_MODULE_NOT_FOUND for scripts/quality/dantotsu-corpus; it ran only with --import ./scripts/typescript-resolve.mjs (where: node scripts/quality/check-dantotsu-front-matter.ts)
- [2026-11-30 21:42] `technical-validator` the hook refused git add and git mv in a throwaway repo under the scratchpad, and its own log call registered docs/kaizen/claude/lessons-from-pr-434.md with git add -N (where: hook subagent-no-staging, Bash in a scratchpad git init repo)
- [2026-11-30 21:46] `technical-validator` bare node exits with ERR_MODULE_NOT_FOUND for ./dantotsu-corpus; pnpm exec tsx runs it and passes (where: node scripts/quality/check-dantotsu-front-matter.ts)
