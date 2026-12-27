# Friction log of claude/lessons-from-pr-616

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-27 11:00] `transcript-616` the call timed out after 60 s, and the same call then returned 7.2 million characters (where: mcp__claude-code-remote__list_events before_id=e2623aa4, kinds assistant+user)
- [2026-12-27 11:21] `technical-lessons-from-pr-616-2026-12-27-1114` a replayed branch that merged main got no gate for the merge-base of origin/main, with both its pushes recorded (where: scripts/pre-push-passed.sh)
- [2026-12-27 12:10] `visual-lessons-from-pr-616-2026-12-27-1150` A function passed to Playwright's page.evaluate from a tsx script failed with 'ReferenceError: __name is not defined' until the page defined globalThis.__name (where: tsx script, page.evaluate)
- [2026-12-27 12:10] `visual-lessons-from-pr-616-2026-12-27-1150` The phone session showed Archipel in English, while the spec quotes its labels in French (where: scripts/phone.sh start http://localhost:5181/)
- [2026-12-27 12:10] `visual-lessons-from-pr-616-2026-12-27-1150` Reaching a crossed rush of six took a snapshot written with psql: the spec names the state, and no script of the repository creates it on a served app (where: Archipel local database, game.snapshot)
- [2026-12-27 12:10] `visual-lessons-from-pr-616-2026-12-27-1150` 375 x 553 stands for an iPhone SE in Safari in docs/standards/05-frontend-architecture.md, and the agent definition asks to measure it with insets of 50 and 34 px (where: .claude/agents/visual-validator.md, insets of 50 and 34 px on the six screens)
- [2026-12-27 12:51] `visual-lessons-from-pr-616-2026-12-27-1231` the scripts named a worktree path that no longer exists, so they had to be edited before they ran (where: work_dir of the 11:50 run, sweep.sh and sweep.mts)
- [2026-12-27 13:47] `visual-lessons-from-pr-616-2026-12-27-1328` the spec says one answer shows whole on the six screens, and does not say whether that holds with insets of 50 and 34 px, where none shows whole at 320 x 568 and 375 x 553 (where: docs/features/meta/lessons-from-pr-616/spec/spec.md behaviour 9)
- [2026-12-27 15:02] `technical-lessons-from-pr-616-2026-12-27-1414` after the vitest parents were killed, four workers and their browsers kept running with parent 1 and kept writing to the output files of the next run (where: pnpm exec vitest run --config vitest.browser.config.ts in apps/archipel)
