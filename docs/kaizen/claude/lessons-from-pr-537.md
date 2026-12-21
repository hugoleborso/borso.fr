# Friction log of claude/lessons-from-pr-537

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-20 19:24] `main` auto mode refused the exact command as Destructive or Unwanted Actions with Bash(scripts/pr/merge-kaizen.sh) in .claude/settings.json, after the session restarted and re-read its instruction files; the operator then granted that one run and it merged as 4a699d467 (where: scripts/pr/merge-kaizen.sh on PR #537, 2026-12-20 19:23 UTC)
- [2026-12-20 19:24] `main` the entry says the exact rule is measured on the next kaizen merge; that merge was the measurement and was refused (where: docs/knowledge/the-auto-mode-classifier-refuses-guard-probes.md, merged in 4a699d467)
- [2026-12-20 19:24] `main` the merge went through the script, so the merge-deploys-prod hook's post-merge text (follow-ups, seeding the sweep) never printed (where: scripts/pr/merge-kaizen.sh 537)
- [2026-12-20 19:31] `hook:no-swallowed-push` piped git push or git commit without pipefail (where: Bash git add docs/features/meta/lessons-from-pr-537/inventory.md docs/features/meta/lessons-from-pr-537/c … Claude-Session: https://claude.ai/code/session_01K69KnBrpNGpwv79UZ61ori" 2>&1 | tail -15; echo rc=$?)
