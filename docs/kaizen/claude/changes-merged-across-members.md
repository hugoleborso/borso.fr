# Friction log of claude/changes-merged-across-members

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-26 20:43] `merged-tracks` adding one optional array field to save_song put the tool list at 19100 characters against 19000; the list measured about 18997 before the field (where: apps/pragma/api/src/mcp/tool-budget.test.ts:243)
- [2026-12-26 20:43] `merged-tracks` printed 'Unknown command: offline' while --help lists 'offline [on|off]'; 'set offline on' worked (where: agent-browser --session mergedtracks offline on)
- [2026-12-26 20:43] `merged-tracks` the notice of a refused change named the list only ('Songs'), where the spec of the merged source tracks asks for the name of the song (where: apps/pragma/site/src/components/molecules/RefusedChangePlace.tsx:15)
- [2026-12-26 20:43] `main` printed 'added 574, removed 211'; the ask the operator made on the sweep's pull request was implemented on the sweep's branch (where: scripts/kaizen.sh balance, on claude/lessons-from-pr-597 with the operator's concurrency ask in it)
