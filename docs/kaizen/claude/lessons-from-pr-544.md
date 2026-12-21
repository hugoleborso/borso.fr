# Friction log of claude/lessons-from-pr-544

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-21 00:45] `hook:no-discarding-reset` discarded uncommitted work without saving it first (where: Bash rm scripts/hooks/checks/fetch-after-merge.core.ts && git checkout -q -- scripts/hooks/hook-events.ts 2>&1; git status --short; scripts/kaizen.sh balance | head -1)
