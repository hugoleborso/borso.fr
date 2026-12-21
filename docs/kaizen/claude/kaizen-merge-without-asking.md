# Friction log of claude/kaizen-merge-without-asking

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-20 17:30] `hook:commitlint` commitlint refused a commit message: feat(meta): a project permission rule lets the kaizen merge script run without the auto mode classifier (where: .husky/commit-msg)
- [2026-12-20 17:30] `hook:open-pr` refused a pull request body: the pull request is outside the budget: [pr-body] Validation item 1: 138 countable chars, limit 100 [pr-body] 1 violation(s) in the title and body (where: Bash b=/tmp/claude-0/s/174595812740/scratchpad/main/body-merge.md && python3 - $b <<'EOF' import sys p=sy …  operator' -F body=@$b --jq .number) && echo $n && pnpm exec tsx scripts/pr/check-pr-body.ts --pr $n)
