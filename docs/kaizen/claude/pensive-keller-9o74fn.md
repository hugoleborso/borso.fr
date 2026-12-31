# Friction log of claude/pensive-keller-9o74fn

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-31 06:07] `hook:npx-runs-pnpm-exec` ran npx, which downloads a tool the workspace does not install (where: Bash cd /home/user/borso.fr; python3 - <<'E' import re p='apps/pragma/site/src/lib/screen-placement.core. … ragma; cat package.json | grep '"test'; npx vitest run site/src/lib/screen-placement 2>&1 | tail -60)
- [2026-12-31 06:08] `hook:no-swallowed-push` piped git push or git commit without pipefail (where: Bash cd /home/user/borso.fr; git add apps/pragma docs/features/pragma/placement-check-on-ios docs/knowled … pm --filter @borso-app/pragma run test:core --changed origin/main --coverage 2>&1 | tail -25) & wait)
- [2026-12-31 06:13] `technical-placement-check-on-ios-2026-12-31-0610` subtracts visualViewport.offsetTop from getBoundingClientRect, while docs/knowledge/agentic-device-testing.md says iOS boxes already count from the visible screen (where: scripts/browser/iphone-run.ts:23)
- [2026-12-31 06:36] `hook:no-discarding-reset` discarded uncommitted work without saving it first (where: Bash git restore -- apps/pragma/site/src/lib/screen-placement.adapter.ts apps/pragma/site/src/lib/screen-placement.core.ts)
- [2026-12-31 06:47] `hook:no-discarding-reset` discarded uncommitted work without saving it first (where: Bash set -eo pipefail; cd /home/user/borso.fr; S=/tmp/claude-0/-home-user-borso-fr/f69389a6-f0fd-53e1-bde … ; git diff --stat origin/main | tail -14; git status --short; cat .claude/skills/open-pr/template.md)
- [2026-12-31 06:47] `main` the second tap failed three times out of three with 'The calibration overlay has not observed this tap yet', and the keyboard was closed afterwards (where: scripts/iphone.sh, tap input[type=password] with the keyboard open, runs 52916605045 and 52916605021)
