# Friction log of claude/lessons-from-pr-596

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-26 16:18] `hook:no-discarding-reset` discarded uncommitted work without saving it first (where: Bash cd /home/user/borso.fr; S=/tmp/claude-0/s/165263397072/scratchpad; F=f0aa42dfffa188c49d2266704433923 … one.yml; cat scripts/browser/turn-shell/run.sh | tail -22 git log --format=%B -1 27998f1a1 | tail -4)
- [2026-12-26 16:19] `hook:no-swallowed-push` piped git push or git commit without pipefail (where: Bash cd /home/user/borso.fr; git status --short | head python3 - <<'E' import re p='scripts/browser/turn- … sion: https://claude.ai/code/session_01K69KnEYTPw63wyEHAWYK7y" 2>&1 | tail -15; git log --oneline -2)
- [2026-12-26 16:19] `hook:no-discarding-reset` discarded uncommitted work without saving it first (where: Bash S=/tmp/claude-0/s/165263397072/scratchpad; git show HEAD --stat --format=%s | head; cp docs/kaizen/c … t status --short; sed -n 1,200p scripts/browser/iphone-run.ts | grep -n "rotate\|eval\|orientation" )
- [2026-12-26 16:19] `hook:no-discarding-reset` discarded uncommitted work without saving it first (where: Bash git restore .github/workflows/iphone.yml)
- [2026-12-26 16:24] `hook:agent-after-route` apps/borsouvertures/site/src/routes/OpeningTrainerPage.lines.test.tsx changed before /route ran (where: Bash cd /home/user/borso.fr; S=/tmp/claude-0/s/165263397072/scratchpad/sweep; python3 - <<'E' p='scripts/ … er close"; pnpm exec tsx scripts/browser/screens.ts $S/shots --session k597 2>&1 | head -1; $A close)
- [2026-12-26 16:24] `hook:no-swallowed-push` sent git push or git commit errors to /dev/null (where: Bash cd /home/user/borso.fr; S=/tmp/claude-0/s/165263397072/scratchpad/sweep # real-git replay of the sta … ?$'); scripts/kaizen.sh balance 2>/dev/null; wc -l scripts/*.sh scripts/*/*.ts | sort -rn | head -40)
