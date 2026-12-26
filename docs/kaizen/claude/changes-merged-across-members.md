# Friction log of claude/changes-merged-across-members

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-26 20:43] `merged-tracks` adding one optional array field to save_song put the tool list at 19100 characters against 19000; the list measured about 18997 before the field (where: apps/pragma/api/src/mcp/tool-budget.test.ts:243)
- [2026-12-26 20:43] `merged-tracks` printed 'Unknown command: offline' while --help lists 'offline [on|off]'; 'set offline on' worked (where: agent-browser --session mergedtracks offline on)
- [2026-12-26 20:43] `merged-tracks` the notice of a refused change named the list only ('Songs'), where the spec of the merged source tracks asks for the name of the song (where: apps/pragma/site/src/components/molecules/RefusedChangePlace.tsx:15)
- [2026-12-26 20:43] `main` printed 'added 574, removed 211'; the ask the operator made on the sweep's pull request was implemented on the sweep's branch (where: scripts/kaizen.sh balance, on claude/lessons-from-pr-597 with the operator's concurrency ask in it)
- [2026-12-26 20:48] `hook:no-discarding-reset` discarded uncommitted work without saving it first (where: Bash { mkdir -p "$HOME/.cache/discarded-work" && git diff --binary --no-color HEAD -- apps/pragma > "$HOM … --staged --worktree apps/pragma; }; git status --short | cat; git diff HEAD --stat -- apps | tail -1)
- [2026-12-26 20:59] `hook:npx-runs-pnpm-exec` ran npx, which downloads a tool the workspace does not install (where: Bash cd apps/pragma && sed -i 's|expect(JSON.stringify(tools).length).toBeLessThanOrEqual(TOOL_LIST_CHARA … project back-e2e-assistants api/src/mcp/tool-budget.test.ts -t "keeps the tool list" 2>&1 | tail -30)
- [2026-12-26 21:38] `hook:no-test-double-dash` passed -- to a pnpm test script, which makes Vitest run every file (where: Bash cd apps/pragma && python3 - <<'EOF' f='api/src/mcp/tool-budget.test.ts' s=open(f).read() import re i … es not meet" /tmp/claude-0/s/649708092418/scratchpad/every-list/core.log | sort | uniq -c | head -40)
- [2026-12-26 21:42] `hook:no-discarding-reset` discarded uncommitted work without saving it first (where: Bash git checkout -- apps/pragma/api/src/mcp/tool-budget.test.ts)
- [2026-12-26 21:43] `every-list` the edit form of the fixture song rendered with Title and Artist empty, and singleSongSchema answered Invalid GUID for the id song-1 (where: apps/pragma/site/src/routes/catalog/SongDetailPage.test.tsx:453)
- [2026-12-26 21:43] `every-list` the tool list measured 18 999 characters of 19 000 before any tool took seen, and one seen record cost 85 characters (where: apps/pragma/api/src/mcp/tool-budget.test.ts:243)
- [2026-12-26 21:43] `every-list` a title under it.skipIf(...)( and one under it.each(CASES.flatMap(...))( were not read as tests, so a Held by line could not name them (where: scripts/check-vocabulary-paths.sh read_test_titles)
- [2026-12-26 21:43] `every-list` a second buildAuthenticatedApp in one test left the rows of the first, and a reader taking defaults[0] read the other member's score (where: apps/pragma/test/two-changes-to-one-row.test.ts)
