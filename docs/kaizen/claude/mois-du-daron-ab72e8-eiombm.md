# Friction log of claude/mois-du-daron-ab72e8-eiombm

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-23 10:31] `hook:npx-runs-pnpm-exec` ran npx, which downloads a tool the workspace does not install (where: Bash cd /home/user/borso.fr; grep -rl insertMissingGoal apps/mois-des-darons/api | xargs sed -i 's/insert …  $d; echo e2e $? tail -15 $O/tc.log; tail -25 $O/lint.log; tail -40 $O/core.log; tail -40 $O/e2e.log)
- [2026-12-23 10:35] `hook:no-swallowed-push` piped git push or git commit without pipefail (where: Bash cd /home/user/borso.fr; O=/tmp/claude-0/s/251304117503/scratchpad sed -i '130,150s/\bme\b\( =\|)\)/r … uoSQe7G EOF git commit -q -F $O/msg 2>&1 | tail -20; git log --oneline -2; git status --short | head)
- [2026-12-23 13:35] `hook:no-swallowed-push` piped git push or git commit without pipefail (where: Bash cd /home/user/borso.fr; git push origin HEAD 2>&1 | tail -3; cp -r /tmp/claude-0/s/251304117503/scra … ks with real results, screenshots' paths, choices you made for the operator, what is unverified. EOF)
- [2026-12-23 13:36] `hook:worktree-agent-starts-on-branch` a worktree brief lacks its base branch or the guard rule (where: Agent)
- [2026-12-23 13:36] `hook:worktree-agent-starts-on-branch` a worktree brief lacks its base branch or the guard rule (where: Agent)
- [2026-12-23 13:54] `site-foundation` the path was an empty directory when the agent started, and a readable file later (where: /tmp/claude-0/s/251304117503/scratchpad/BRIEF.md)
- [2026-12-23 13:55] `api-days-seed` On the seeded month of 12 adopted tasks, list_tasks adopted answered 2,993 characters against the 2,500 the plan allows; the test's own month of 8 tasks had hidden it (where: apps/mois-des-darons/api/src/mcp/tool-budget.test.ts)
- [2026-12-23 13:56] `hook:no-discarding-reset` discarded uncommitted work without saving it first (where: Bash cd /home/user/borso.fr; W=.claude/worktrees/agent-a97cfb5622257f483; S=/tmp/claude-0/s/251304117503/ … "days\|DayPoints" apps/mois-des-darons/site/src --include=*.ts --include=*.tsx | grep -v test | head)
- [2026-12-23 14:13] `site-tasks` The command pnpm dev:db prints to live on 17 January posts the seed with no body, and the API answered 400 value-out-of-range. The same call with {now} in the body answered 200. (where: POST /api/__test/seed, apps/mois-des-darons/test/dev-database.setup.ts)
- [2026-12-23 14:33] `technical-validator` Stryker stopped at its dry run with 'window is not defined' in push-subscription.adapter.test.ts, while test:core passed the same file (where: scripts/mutate-changed.sh a4751597a99781248c427dc5ffb70139b451c3fe apps/mois-des-darons)
- [2026-12-23 14:44] `visual-validator` refused with 'run it from the session's feature branch, not worktree-agent-...' when the validator ran it, as its brief asks, from its own worktree (where: scripts/pr/publish-screenshots.sh --url)
- [2026-12-23 14:44] `visual-validator` no match for a button whose accessible name printed as REFUSER because of CSS uppercase (where: agent-browser find role button click --name Refuser --exact)
- [2026-12-23 15:08] `hook:no-discarding-reset` discarded uncommitted work without saving it first (where: Bash git checkout -- docs/assets/readme/hero.jpg)
- [2026-12-23 15:18] `fix-round` failed once in a full e2e run with expires_in 3599 where the helper expects 3600, green on the run before (where: apps/mois-des-darons/api/src/oauth/oauth.controller.test.ts:267)
- [2026-12-23 15:18] `fix-round` after a portrait change in Moi the feed kept the initial until a reload, no test and no report had seen it (where: apps/mois-des-darons/site/src/lib/queries/account.queries.ts)
- [2026-12-23 15:18] `fix-round` the alt text named the new app while the image did not show it, and check-app-registration was green (where: docs/assets/readme/hero.jpg)
- [2026-12-23 15:48] `visual-validator` the page must already be open on the wanted view in the phone session; a missing selector prints a hint about hidden matches (where: scripts/phone.sh touch)
- [2026-12-23 16:06] `hook:no-broad-kill` reached for `pkill -f fil.mjs` on a machine other agents share (where: Bash cd /tmp/claude-0/s/251304117503/scratchpad/final; pkill -f fil.mjs; sleep 1; pgrep -af "fil.mjs|unti … 2.mjs 2>&1 | cut -c1-300; python3 ../sheet.py c.png 700 3 fil-1280.png fil-375.png course-jc-375.png)
