# Friction log of claude/lessons-from-pr-618

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-27 17:22] `hook:no-discarding-reset` discarded uncommitted work without saving it first (where: Bash cd /home/user/borso.fr git checkout -q HEAD -- .claude/skills/route/SKILL.md sed -i 's/ per unmerged … p/msg 2>&1 | tail -15; git log --oneline -1; (scripts/mutate-changed.sh origin/main 2>&1 | tail -15))
- [2026-12-27 17:22] `hook:no-swallowed-push` piped git push or git commit without pipefail (where: Bash cd /home/user/borso.fr git checkout -q HEAD -- .claude/skills/route/SKILL.md sed -i 's/ per unmerged … p/msg 2>&1 | tail -15; git log --oneline -1; (scripts/mutate-changed.sh origin/main 2>&1 | tail -15))
