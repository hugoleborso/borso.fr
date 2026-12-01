# Friction log of claude/lessons-from-pr-450

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-01 02:36] `main` SessionStart failed non-blocking with ERR_MODULE_NOT_FOUND oxc-parser under Node.js v22.23.5; session-env folder empty (where: SessionStart hook output in this session's transcript)
- [2026-12-01 02:38] `hook:open-pr` refused a pull request body: the body field is a shell expansion, $S/body-only.md, which this hook reads before the shell expands it; pass a literal value, or write it to a file in an earlier call and pass the file's literal path (where: Bash S=/tmp/claude-0/-home-user-borso-fr/928e0359-1da2-5acb-ac50-7276e1815a4f/scratchpad; tail -n +3 $S/body.md > $S/body-only.md; gh api repos/hugoleborso/borso.fr/pulls -f title='docs: lessons from PR #4)
- [2026-12-01 02:38] `hook:api-validation` opened a pull request changing an API without a technical-validation report (where: Bash S=/tmp/claude-0/-home-user-borso-fr/928e0359-1da2-5acb-ac50-7276e1815a4f/scratchpad; tail -n +3 $S/body.md > $S/body-only.md; gh api repos/hugoleborso/borso.fr/pulls -f title='docs: lessons from PR #4)
- [2026-12-01 02:42] `technical-validator` No test files found, exiting with code 0, although scripts/hooks/hook.ts changed and session-start-loads-no-package.test.ts reads it (where: pnpm exec vitest run --changed 1febd5f0 (repository root))
- [2026-12-01 02:42] `technical-validator` ERR_MODULE_NOT_FOUND for ./dantotsu-corpus without --import ./scripts/typescript-resolve.mjs (where: node scripts/quality/check-dantotsu-front-matter.ts)
- [2026-12-01 02:42] `technical-validator` pnpm warned Unsupported engine: wanted node >=24, current v22.23.5 (where: pnpm --filter @borso-app/talos exec vitest / oxlint in this validator shell)
