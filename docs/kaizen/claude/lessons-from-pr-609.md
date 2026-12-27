# Friction log of claude/lessons-from-pr-609

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-27 03:28] `hook:spec-brief-runs-a-skill` a brief names a spec but not what to walk in it (where: Agent)
- [2026-12-27 03:28] `hook:agent-runs-in-worktree` a subagent call has no worktree isolation (where: Agent)
- [2026-12-27 03:29] `hook:worktree-agent-starts-on-branch` a worktree brief lacks its base branch or the guard rule (where: Agent)
- [2026-12-27 03:30] `hook:no-discarding-reset` discarded uncommitted work without saving it first (where: Bash cat /tmp/claude-0/s/673221536888/scratchpad/probe/inputs.jsonl | cut -c1-300; git checkout -- script … status --short; grep -n "reset\|worktree" .claude/skills/technical-validation/SKILL.md | cut -c1-500)
- [2026-12-27 03:30] `hook:agent-work-folder` a validator brief names no work folder of its own (where: Agent)
- [2026-12-27 03:35] `hook:no-discarding-reset` discarded uncommitted work without saving it first (where: Bash git -C /tmp/claude-0/s/673221536888/scratchpad/probe/repo reset --hard)
- [2026-12-27 03:50] `hook:no-swallowed-push` piped git push or git commit without pipefail (where: Bash git commit -q -F - <<'E' 2>&1 | tail -25 fix(meta): sweep the friction of PR #609 A validator's rese … : https://claude.ai/code/session_01K69KnDM1Y72dFgq74TxugE E git log --oneline -1; git status --short)
- [2026-12-27 03:57] `hook:no-swallowed-push` piped git push or git commit without pipefail (where: Bash git push -q origin claude/lessons-from-pr-609 2>&1 | tail -4; git status -sb | head -2; pnpm exec tsx scripts/pr/check-feature-records.ts 2>&1 | tail -4; date -u +%Y-%m-%d-%H%M)
- [2026-12-27 04:25] `technical-lessons-from-pr-609-2026-12-27-0421` pnpm printed « Unsupported engine: wanted node >=24 (current v22.24.0) » while node --version in the same worktree prints v24.24.0 (where: the worktree install printed on the first Bash call)
