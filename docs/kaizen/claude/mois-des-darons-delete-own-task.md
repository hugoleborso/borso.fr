# Friction log of claude/mois-des-darons-delete-own-task

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-26 23:23] `hook:no-swallowed-push` piped git push or git commit without pipefail (where: Bash scripts/dev-server.sh stop mois-des-darons | tail -1; git add apps/mois-des-darons docs/features/moi … 8/scratchpad/msg 2>&1 | tail -30; git status -sb | head -4; cat scripts/mutate-changed.sh | head -30)
- [2026-12-26 23:42] `visual-task-deletion-2026-12-26-2324` eleven sign-ins from validation scripts within a few minutes answered 429 too-many-attempts, and the count had to be deleted from account_attempt in the local database (where: scripts/dev-server.sh start mois-des-darons, POST /api/accounts/sign-in)
- [2026-12-26 23:42] `visual-task-deletion-2026-12-26-2324` the tap on the visible label did not exit as a real touch, while a tap on its label element by css did (where: scripts/phone.sh touch 'text=Sans limite' on the open limit choice of a task)
- [2026-12-26 23:42] `visual-task-deletion-2026-12-26-2324` insets set once read back as 0 after the next agent-browser open, so a measuring run named insets measured none on most pages (where: Emulation.setSafeAreaInsetsOverride on http://localhost:5182)
- [2026-12-26 23:59] `visual-task-deletion-2026-12-26-2346` the script of the first run holds the database name of its own worktree, which does not exist for the recheck's worktree (where: visual-task-deletion-2026-12-26-2324/more.mjs)
- [2026-12-27 00:09] `visual-task-deletion-2026-12-27-0000` timed out after 25 s while the list was drawn; the first match is a 0 x 0 row of the hidden À faire view (where: agent-browser wait 'section li' on mois-des-darons ?ecran=taches&vue=au-vote)
