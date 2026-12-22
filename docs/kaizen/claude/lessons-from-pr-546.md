# Friction log of claude/lessons-from-pr-546

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-22 02:00] `hook:no-prettier` ran Prettier in a repository that formats with oxfmt (where: Bash npx prettier --version)
- [2026-12-22 02:27] `hook:no-swallowed-push` piped git push or git commit without pipefail (where: Bash git -C ~/dev/borso.fr rev-parse --short HEAD; git -C ~/dev/borso.fr rev-parse --short origin/main; g …  git push 2>&1 | tail -3; git status --short; git log --oneline -1 origin/claude/lessons-from-pr-546)
