# Friction log of claude/lessons-from-pr-455

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-03 17:53] `hook:no-prettier` ran Prettier in a repository that formats with oxfmt (where: Bash pnpm exec oxlint --type-aware scripts/hooks/checks/no-broad-kill.core.ts scripts/hooks/checks/no-broad-kill.core.test.ts 2>&1 | tail -5; pnpm exec prettier --check scripts/hooks/checks/no-broad-kill.c)
- [2026-12-03 17:55] `hook:no-swallowed-push` sent git push or git commit errors to /dev/null (where: Bash pnpm --filter @borso-app/pragma run typecheck 2>&1 | tail -3; pnpm exec oxlint --type-aware apps/pragma/cdk 2>&1 | tail -2; git stash -q && git commit -q --allow-empty -m tmp 2>/dev/null; git reset -q)
- [2026-12-03 17:57] `transcript-reader` 15 of 17 pages spilled to files of 60k to 410k characters, 4 events typed by the human (where: mcp__claude-code-remote__list_events session_01K69KnCTjaRsbbtM7rd3hDL kinds user)
- [2026-12-03 17:57] `hook:commitlint` commitlint refused a commit message: fix(meta): quote the refused kill in no-broad-kill's summary, since the logged command is cut at 200 characters (where: .husky/commit-msg)
- [2026-12-03 18:02] `hook:open-pr` refused a pull request body: the body field is a shell expansion, $D/body.md, which this hook reads before the shell expands it; pass a literal value, or write it to a file in an earlier call and pass the file's literal path (where: Bash D=/tmp/claude-0/-home-user-borso-fr/dc7031d6-67d6-5028-8e47-d9d86af16929/scratchpad/pr; gh api repos/hugoleborso/borso.fr/pulls -X POST -f title='docs: lessons from PR #455' -f head=claude/lessons-fro)
