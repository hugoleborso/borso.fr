# Friction log of claude/lessons-from-pr-623

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-27 19:09] `hook:worktree-agent-starts-on-branch` a worktree brief lacks its base branch or the guard rule (where: Agent)
- [2026-12-27 19:24] `hook:no-discarding-reset` discarded uncommitted work without saving it first (where: Bash cd /home/user/borso.fr; S=/tmp/claude-0/s/824412213822/scratchpad; diff <(grep "^\[synth" $S/before. … ev/null || ls apps/borso-fr; echo changed; run; git checkout -q -- apps/borso-fr; git status --short)
- [2026-12-27 19:27] `hook:no-swallowed-push` piped git push or git commit without pipefail (where: Bash cd /home/user/borso.fr; S=/tmp/claude-0/s/824412213822/scratchpad; python3 - <<'E' p='scripts/test-f … scripts/test-file-share* timeout 100 git commit -F $S/msg.txt 2>&1 | tail -15; git status -sb | head)
