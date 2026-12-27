# Friction log, claude/simultaneous-writes

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-27 05:35] `fix-lll-0515` tsc printed TS2589 'excessively deep' in LiveFeed.tsx, a file the change did not touch, after admin-errors.core.ts gained one import (where: pnpm --filter @borso-app/last-loop-lepin run typecheck, site/src/components/organisms/LiveFeed.tsx:34)
- [2026-12-27 05:35] `fix-lll-0515` the worktree started on main and the brief's branch had to be reached with a hard reset by hand (where: PreToolUse worktree guard, first Bash call)
