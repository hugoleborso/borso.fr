# Friction log of claude/talos-pwa-redesign-rest

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-08 08:39] `planner2` The graph maps the node kind 'objectifs' to a colour and label, while memory-changes.schema.ts:32 lists the entity kind as 'objectif'. (where: apps/talos/site/src/components/organisms/knowledge-graph.core.ts:47)
- [2026-12-08 08:46] `planner2` onClickCapture suppresses the click only when a gesture fired; a horizontal drag released short of the swipe threshold still produces a click on the row. (where: apps/talos/site/src/lib/press-gesture.hook.ts:93)
- [2026-12-08 09:08] `api-impl2` dev:db failed with column topic of memory_focus_item does not exist: the existing local dev database never received migration 0004, the script only migrated an empty database (where: apps/talos test/dev-database.setup.ts (pnpm run dev:db))
- [2026-12-08 09:08] `api-impl2` max-lines fired on memory-record-operations.service.ts (320) and memory.repository.ts (308) after adding one draft operation and one finder each; both files were already 321 and 330 raw lines on main (where: scripts/lint-staged-files.sh apps/talos/api/src/memory/memory-record-operations.service.ts)
- [2026-12-08 09:08] `api-impl2` spec asks a draft.delete on a removed draft to write no event, while the contract says every applied operation inserts one memory_event (where: spec.md P4.2 vs MEMORY-CONTRACT.md §6 line 176)
- [2026-12-08 09:09] `main` an API agent wrote in the shared checkout while the main session edited and committed spec files there; each turn end the stop hook asked to commit its half-written files (where: Agent tool, claude/talos-pwa-redesign-rest)
