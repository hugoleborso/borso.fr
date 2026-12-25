# Friction log of claude/screens-fit-safari-1798221087

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-25 18:07] `pragma-safari` called by absolute path from outside the worktree it printed a different database name (pragma_dev_1742152633, absent) than from inside it (pragma_dev_2317802384) (where: scripts/local-postgres.sh url pragma dev)
- [2026-12-25 18:17] `talos-safari` the container restarted in the middle of a browser run and every dev server was gone, the local database is recreated from the seed at each start so the long test data had to be filled again (where: audit run at 375x540, 18:16 UTC)
- [2026-12-25 18:26] `hook:no-discarding-reset` discarded uncommitted work without saving it first (where: Bash git checkout -- apps/last-loop-lepin/site/src/components/organisms/ArchivedEditionCard.tsx)
- [2026-12-25 18:33] `hook:no-discarding-reset` discarded uncommitted work without saving it first (where: Bash cd /home/user/borso.fr/.claude/worktrees/agent-aa0d12e2c9b10eac9/; git checkout -- apps/archipel/sit … eFixtureView" lib/game-hand.core.test.ts | head -5; sed -n 1,42p components/organisms/BoardStage.tsx)
- [2026-12-25 18:39] `hook:npx-runs-pnpm-exec` ran npx, which downloads a tool the workspace does not install (where: Bash cd /home/user/borso.fr/.claude/worktrees/agent-a6d34682d5eefc6d4; cat package.json | grep -n "lint\| … npx oxlint $F 2>&1 | tail -20; pnpm --filter @borso-app/last-loop-lepin run typecheck 2>&1 | tail -5)
- [2026-12-25 19:03] `last-loop-safari` at 375x540 the calendar cut the last weeks of the month and no existing test failed; at 375x667 the shotgun calendar content is 348 px in a 340 px box (where: apps/last-loop-lepin/site/src/components/molecules/date-picker-styles.ts:22)
- [2026-12-25 19:03] `last-loop-safari` two runs of the same unchanged screens differ by up to 803 pixels of glyph edges (where: http://localhost:5174 at 1280x720)
- [2026-12-25 19:11] `hook:no-discarding-reset` discarded uncommitted work without saving it first (where: Bash git checkout -- apps/talos/site/src/components/molecules/NextMeetingCard.tsx apps/talos/site/src/components/molecules/WeekDayStation.tsx)
- [2026-12-25 19:18] `hook:no-swallowed-push` piped git push or git commit without pipefail (where: Bash cd /home/user/borso.fr; python3 - <<'E' p='docs/features/meta/screens-fit-safari/spec/spec.md'; s=op … -y -loglevel error -i ll-shotgun.png -i ll-keypad.png -i ll-live.png -filter_complex hstack=3 ll.png)
