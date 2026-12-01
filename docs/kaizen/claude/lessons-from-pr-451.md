# Friction log of claude/lessons-from-pr-451

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-01 02:36] `hook:no-prettier` ran Prettier in a repository that formats with oxfmt (where: Bash python3 - <<'EOF' t='scripts/hooks/pull-request-call.core.test.ts'; s=open(t).read() old=""" read('cd "$DIRECTORY" && gh api repos/o/r/pulls -F body=@body.md', { '/work/body.md': 'B' }), ).toMatchObje)
- [2026-12-01 02:40] `hook:no-swallowed-push` sent git push or git commit errors to /dev/null (where: Bash T=$'\n\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>\nClaude-Session: https://claude.ai/code/session_01K69KnENqhx36DYEL2ACWFp' git add scripts/hooks/pull-request-call.core.ts scripts/hooks/)
- [2026-12-01 02:54] `hook:open-pr` refused a pull request body: the body is outside the budget: [pr-body] Body: 704 countable chars, limit 700 [pr-body] 1 violation(s) in the body (where: Bash gh api repos/hugoleborso/borso.fr/pulls -X POST -f title="docs: lessons from PR #451" -f head=claude/lessons-from-pr-451 -f base=main -F body=@/tmp/claude-0/-home-user-borso-fr/4a4c5b6d-e540-5327-bb74)
