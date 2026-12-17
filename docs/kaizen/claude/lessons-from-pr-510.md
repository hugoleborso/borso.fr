# Friction log of claude/lessons-from-pr-510

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-16 09:15] `operator-messages-510` a kinds=[user] page of 100 events came back inline at about 45k characters into the agent's context, while kinds=[user,assistant] pages of the same session spilled to files of 78k to 696k characters; each page covered 2 to 10 minutes of activity, 15 pages for the whole session (where: mcp__claude-code-remote__list_events session_01K69KnArSGTk5W63c6wrWgu kinds=[user])
- [2026-12-16 09:31] `visual-validator` No element found by text, while the snapshot listed link "Trouver un créneau"; an eval element.click() on a[href="/sessions/slots"] worked (where: agent-browser find text "Trouver un créneau" click on http://localhost:5174/sessions)
- [2026-12-16 09:31] `visual-validator` Spec names /app/sessions/find; the route is /sessions/slots, reached from the Sessions page link (where: docs/features/meta/lessons-from-pr-510/spec/spec.md item 2)
- [2026-12-16 09:31] `visual-validator` Every seeded song has only a Spotify search link; Deezer, YouTube and other listen links needed three links added through the song edit page (where: pragma seed, /catalog/<id>)
- [2026-12-16 09:35] `main` auto mode classifier refused the visual-validator recheck as Auto-Mode Bypass; the first visual-validator dispatch of this sweep at 09:25 went through (where: Agent tool, visual-validator recheck dispatch)
- [2026-12-16 10:03] `hook:no-swallowed-push` sent git push or git commit errors to /dev/null (where: Bash scripts/kaizen.sh log --where "Agent tool, visual-validator recheck dispatch after .claude/settings. … s/claude/lessons-from-pr-510 | cut -c1-9; git rev-parse --short=9 HEAD; git status --short | head -3)
- [2026-12-16 10:03] `main` auto mode classifier refused the recheck as Auto-Mode Bypass with the allow rule committed in this running session (where: Agent tool, visual-validator recheck dispatch after .claude/settings.json allowed Agent(visual-validator))
- [2026-12-16 13:53] `hook:agent-runs-in-worktree` a subagent call has no worktree isolation (where: Agent)
- [2026-12-16 10:05] `main` first visual-validator dispatch of a session started after the settings.json allow rule was refused as Auto-Mode Bypass (where: Agent(visual-validator) dispatch, 10:05 UTC)
- [2026-12-16 13:53] `main` visual-validator dispatch refused as Auto-Mode Bypass right after the operator answered Run visual recheck (where: Agent(visual-validator) dispatch, 13:52 UTC)
- [2026-12-16 14:00] `hook:agent-runs-in-worktree` a subagent call has no worktree isolation (where: Agent)
- [2026-12-16 14:07] `visual-validator` click refused with 'covered by <::after>' while elementFromPoint at the centre returns the anchor itself; its ::after is absolute with empty content (where: agent-browser click @ref on pragma a[data-variant] (/sessions 'Trouver un créneau', song 'Modifier'))
- [2026-12-16 14:07] `main` Agent refusal said auto mode flagged the call as written and a hook then changed it (where: scripts/hooks/checks/worktree-agent-starts-on-branch.core.ts)
- [2026-12-16 14:09] `hook:pre-push-conflict` pre-push refused a branch that conflicts with origin/main (where: .husky/pre-push)
- [2026-12-16 14:10] `visual-validator` the worktree guard refused writing the brief's report_path in the shared checkout; report written to the worktree copy instead, while agent-browser screenshots to the shared evidence_dir succeeded (where: Write to report_path /home/user/borso.fr/docs/features/meta/lessons-from-pr-510/validation/)
- [2026-12-16 14:12] `hook:open-pr` refused a pull request body: --input points at a missing path: /tmp/claude-0/s/570358284458/scratchpad/pr.json. This hook reads it before the command runs, so write it in an earlier call (where: Bash python3 -c " import json;print(json.dumps({'title':'docs: lessons from PR #510','head':'claude/lesso … rso/borso.fr/pulls --input /tmp/claude-0/s/570358284458/scratchpad/pr.json --jq '.number, .html_url')
- [2026-12-17 09:20] `hook:worktree-agent-starts-on-branch` a worktree brief lacks its base commit or the guard rule (where: Agent)
