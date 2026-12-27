# Friction log of claude/still-table

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-27 18:15] `main` the hook logged one line on each of 29 calls after the subagent ran /route, reads included (where: scripts/hooks/checks/agent-after-route.core.ts, in a subagent)
- [2026-12-27 17:32] `hook:no-whole-browser-suite` ran a whole browser suite, which CI runs on the pull request (where: Bash cd /home/user/borso.fr/.claude/worktrees/agent-a7aff6559287209e0/apps/archipel; W=/tmp/claude-0/s/40 … ; (time pnpm --filter @borso-app/archipel run test:browser) > $W/base.log 2>&1; tail -20 $W/base.log)
- [2026-12-27 17:32] `still-table` the brief asks for the whole browser suite measured and run three times, and hook no-whole-browser-suite refuses it (where: pnpm --filter @borso-app/archipel run test:browser)
- [2026-12-27 17:35] `still-table` the hook repeats 'This session has not run /route' after the Skill tool ran route in the subagent, on calls that change no file (where: scripts/hooks/checks/agent-after-route.core.ts, in a subagent)
- [2026-12-27 18:14] `hook:pre-push-conflict` pre-push refused a branch that conflicts with origin/main (where: .husky/pre-push)
- [2026-12-27 18:14] `hook:no-discarding-reset` discarded uncommitted work without saving it first (where: Bash cd /home/user/borso.fr; S=/tmp/claude-0/s/407491191301/scratchpad; L=docs/kaizen/claude/great-farada … sh $?; tail -4 $S/p-k.log; git status -sb | head -4; (pnpm install --frozen-lockfile 2>&1 | tail -2))
- [2026-12-27 18:30] `main` the brief's agent inferred 60 to 90 s more for the job, and two shards took 373 s and 310 s where one job had taken about 300 s that morning (where: archipel-table jobs 161261677071 and 161261677152 of PR #623)
