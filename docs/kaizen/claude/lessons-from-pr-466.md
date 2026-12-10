# Friction log of claude/lessons-from-pr-466

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-08 11:43] `hook:open-pr` refused a pull request body: the body field is a shell expansion, $D/body.md, which this hook reads before the shell expands it; pass a literal value, or write it to a file in an earlier call and pass the file's literal path (where: Bash git push -u origin claude/lessons-from-pr-466 2>&1 | tail -6; D=/tmp/claude-0/s/209845510561/scratchpad/pr; pnpm exec tsx scripts/pr/check-pr-body.ts $D/draft.md --render > $D/body.md && printf '\n🤖 )
