# Friction log of claude/pragma-offline-first

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-25 11:57] `main` the entry says DSQL has no foreign keys; the AWS page working-with-postgresql-compatibility-unsupported-features, read 2026-12-25, says it supports foreign keys and PL/pgSQL triggers (where: docs/knowledge/dsql-postgres-compat-gaps.md)
- [2026-12-25 11:58] `hook:no-swallowed-push` piped git push or git commit without pipefail (where: Bash D=docs/features/pragma/the-whole-band-without-network/spec && mkdir -p $D && cat > $D/spec.md <<'EOF … echo "exit $?"; git push -u origin claude/pragma-offline-first 2>&1 | tail -5; git status -sb | head)
- [2026-12-25 17:58] `main` the first draft rejected TanStack DB from its documentation page alone; the operator objected, and the package source plus a prototype contradicted two of the four stated losses (where: docs/adr/2026-12-25T1157-pragma-is-offline-first-through-tanstack-db.md)
- [2026-12-26 00:15] `hook:pre-push-conflict` pre-push refused a branch that conflicts with origin/main (where: .husky/pre-push)
- [2026-12-26 00:17] `hook:npx-runs-pnpm-exec` ran npx, which downloads a tool the workspace does not install (where: Bash cd /home/user/borso.fr/apps/pragma; sed -i "s/precedingIds: \[\"entry-0\"\],/precedingIds: ['entry-1 … c/components/organisms site/src/routes/setlists site/src/lib domain api/src/setlists 2>&1 | tail -90)
- [2026-12-26 01:23] `technical-the-whole-band-without-network-2026-12-26-0108` the install the worktree hook runs prints: Unsupported engine: wanted node >=24, current v22.24.0 (where: git reset --hard claude/pragma-offline-first)
- [2026-12-26 01:25] `hook:no-swallowed-push` piped git push or git commit without pipefail (where: Bash cd /home/user/borso.fr; git worktree remove --force .claude/worktrees/agent-ac2236457fbb2f017 && git … " 2>&1 | tail -4; git log -1 --oneline; mkdir -p /tmp/claude-0/s/732851822523/scratchpad/fix-round-1)
- [2026-12-26 01:25] `hook:worktree-agent-starts-on-branch` a worktree brief lacks its base branch or the guard rule (where: Agent)
- [2026-12-26 01:45] `fix-round-1` waited ten seconds then said fewer than 2 writers waited: the drizzle table setlistTable is named setlist_sheet, and a table named setlist also exists (where: apps/pragma/test/database-utils.ts runWithWritesToTableHeld('setlist', 2, ...))
- [2026-12-26 02:00] `visual-the-whole-band-without-network-2026-12-26-0155` the page is blank offline: vite preview answers with Vary: Origin, and the check passes only through a proxy that strips the header (where: scripts/dev-server.sh start pragma --built, then a cold open offline)
- [2026-12-26 03:07] `visual-the-whole-band-without-network-2026-12-26-0155` navigator.onLine was true on the next page opened after the first call, and false only after a second call (where: agent-browser set offline on)
- [2026-12-26 04:06] `fix-round-2` a TanStack DB collection whose first read failed kept status error after a later read answered 200, and every live query over it stayed empty until a reload (where: apps/pragma/site/src/lib/band/band-collections.setup.ts)
- [2026-12-26 04:06] `fix-round-2` subscribeChanges without options delivered no delete event for a row loaded before the subscription, at three call sites (where: apps/pragma/site/src/lib/band/told-refusals.store.ts:76)
- [2026-12-26 04:06] `fix-round-2` the throttled save of one test wrote the disk of the next one, so a test passed alone and failed in the file (where: apps/pragma/site/src/routes/band-without-network.test.tsx)
