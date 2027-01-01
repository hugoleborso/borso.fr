# Friction log of worktree-wf_adb0dc7e-657-8

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2027-01-01 02:59] `hook:npx-runs-pnpm-exec` ran npx, which downloads a tool the workspace does not install (where: Bash cd /home/user/borso.fr/.claude/worktrees/wf_adb0dc7e-657-8; python3 -I - <<'E' import re p='packages … PATH=/opt/node24/bin:$PATH; cd packages/shared && npx --no-install tsc --noEmit -p . 2>&1 | head -30)
- [2027-01-01 03:00] `hook:no-discarding-reset` discarded uncommitted work without saving it first (where: Bash cd /home/user/borso.fr/.claude/worktrees/wf_adb0dc7e-657-8; git checkout -q HEAD~1 -- scripts/gates/ … der.adapter.test.ts 2>&1 | grep -vE '^\{"service' | head -80; pnpm exec tsc --noEmit -p . | head -20)
