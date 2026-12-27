# Friction log, claude/simultaneous-writes

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-27 05:35] `fix-lll-0515` tsc printed TS2589 'excessively deep' in LiveFeed.tsx, a file the change did not touch, after admin-errors.core.ts gained one import (where: pnpm --filter @borso-app/last-loop-lepin run typecheck, site/src/components/organisms/LiveFeed.tsx:34)
- [2026-12-27 05:35] `fix-lll-0515` the worktree started on main and the brief's branch had to be reached with a hard reset by hand (where: PreToolUse worktree guard, first Bash call)
- [2026-12-27 05:55] `hook:no-whole-browser-suite` ran a whole browser suite, which CI runs on the pull request (where: Bash cd /home/user/borso.fr/.claude/worktrees/ci-pr; python3 - <<'E' import re d='apps/archipel/browser/' … wser.log | grep -E "✓ browser|Test Files|Tests |Duration|share\]|FAIL|×|Error" | cut -c1-190; uptime)
- [2026-12-27 06:36] `technical-ci-under-five-minutes-2026-12-27-0613` the brief named @borso-app/archipel alone, and the diff also changes pragma, borsouvertures, packages/shared and scripts (where: technical-validator brief, app_pkg field)
