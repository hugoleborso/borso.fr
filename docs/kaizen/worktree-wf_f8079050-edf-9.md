# Friction log of worktree-wf_f8079050-edf-9

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-25 22:01] `hook:no-discarding-reset` discarded uncommitted work without saving it first (where: Bash cd /home/user/borso.fr/.claude/worktrees/wf_f8079050-edf-9/apps/pragma/site/src git checkout -- one- … ; grep -E "FAIL|Tests |Test Files" /tmp/claude-0/s/732851822523/scratchpad/implementation-07/e2e.log)
- [2026-12-25 22:09] `implementation-07` jsonRequest sent content-type application/json with no body, so a route that gained an optional JSON body answered 400 in the tests, while the site sends no content-type without a body (where: apps/pragma/test/auth-utils.ts:167)
