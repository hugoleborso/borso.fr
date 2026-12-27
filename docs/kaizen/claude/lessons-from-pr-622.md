# Friction log of claude/lessons-from-pr-622

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-27 19:41] `hook:no-test-double-dash` passed -- to a pnpm test script, which makes Vitest run every file (where: Bash (pnpm --filter @borso-app/archipel run test:browser -- browser/seat-row.phone browser/crowded-table. … | tail -15); S=/tmp/claude-0/s/115570833521/scratchpad; ls $S/out; python3 $S/dup.py mois-des-darons)
- [2026-12-27 19:42] `hook:agent-runs-in-worktree` a subagent call has no worktree isolation (where: Agent)
- [2026-12-27 19:43] `hook:no-swallowed-push` piped git push or git commit without pipefail (where: Bash T=$'\n\nCo-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>\nClaude-Session: https://claude.ai/c … ile nobody committed still walks again.$T" 2>&1 | tail -20; git log --oneline -3; git status --short)
- [2026-12-27 19:52] `hook:open-pr` refused a pull request body: the body field points at a path that is missing, or that an earlier part of this command names: /tmp/claude-0/s/115570833521/scratchpad/body.md. This hook reads it before the command runs, so write it in an earlier call and post it in a call of its own (where: Bash S=/tmp/claude-0/s/115570833521/scratchpad; sed -i 's/| dantotsu | 2 |/| dantotsu | 1 |/; s/| merged  …  draft=true -F body=@/tmp/claude-0/s/115570833521/scratchpad/body.md --jq '.number,.html_url,.draft')
- [2026-12-27 22:51] `technical-lessons-from-pr-622-2026-12-27-2235` a change of site/src/styles/tokens.css alone selected no test and exited 0, while site/src/styles/palette.test.ts reads that file by path (where: pnpm --filter @borso-app/skull-king run test:core --changed e3a2d1698a8c80028f0fce791cca24af610c0334)
