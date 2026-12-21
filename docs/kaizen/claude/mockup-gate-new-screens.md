# Friction log of claude/mockup-gate-new-screens

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-21 00:24] `hook:no-discarding-reset` discarded uncommitted work without saving it first (where: Bash git fetch -q origin && git stash -q -u && git reset -q --hard origin/main && git stash pop -q && git status --short && ls docs/dantotsus/the-spec-the-hook-accepted-without-its-mockups.md)
- [2026-12-21 00:27] `hook:open-pr` refused a pull request body: the pull request is outside the budget: [pr-body] Validation item 1: 145 countable chars, limit 100 [pr-body] 1 violation(s) in the title and body (where: Bash B=/tmp/claude-0/s/585847848844/scratchpad/body2.md; python3 - <<'EOF' p='/tmp/claude-0/s/58584784884 … at(meta): a new screen waits for a mockup linked from the spec' -F body=@$B --jq '.number,.html_url')
- [2026-12-21 00:34] `hook:no-discarding-reset` discarded uncommitted work without saving it first (where: Bash git checkout -q origin/main -- scripts/hooks/checks/kaizen-sweep-is-seeded.core.ts 2>/dev/null; sed -n 1,80p scripts/hooks/checks/kaizen-sweep-is-seeded.core.ts | grep -vE '^\s*$' | head -60)
