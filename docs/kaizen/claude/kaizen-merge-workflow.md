# Friction log of claude/kaizen-merge-workflow

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-20 20:06] `main` auto mode refused the merge script in a session that loaded Bash(scripts/pr/merge-kaizen.sh) at start; the operator approved it in the app (where: scripts/pr/merge-kaizen.sh on PR #542, 2026-12-20 19:42 UTC)
- [2026-12-20 20:07] `hook:open-pr` refused a pull request body: the pull request is outside the budget: [pr-body] Validation item 2: a gap links no docs/knowledge entry naming the missing tool; run the check instead, as PR #421 could have with jsqr [pr-body] 1 violation(s) in the title and body (where: Bash b=/tmp/claude-0/s/677179853646/scratchpad/main/body2.md && python3 - $b <<'EOF' import sys;p=sys.arg … ase=main -f title='feat(meta): GitHub merges labelled kaizen pull requests' -F body=@$b --jq .number)
