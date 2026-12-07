# Friction log of claude/talos-pwa-redesign-home-todo

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-07 18:10] `spec-writer` brief asks visible text in fr and en; talos declares ONLY_LOCALE fr and has no en.json (where: apps/talos/site/src/i18n/i18n.setup.ts:5)
- [2026-12-07 18:10] `spec-writer` todo extra is [string,string] pairs and todo.update takes no extra; formats-pwa.md gives extra.pret as an object {lien, recap} (where: apps/talos/api/src/memory/memory-changes.schema.ts:146-155)
- [2026-12-07 18:10] `spec-writer` focus.replace items are {title, why, horizon}; focus_candidats carry sujet, so a focus item cannot name its subject (where: apps/talos/api/src/memory/memory-changes.schema.ts:157-168)
- [2026-12-07 18:10] `spec-writer` the only link to /settings is the today header; the mockup homeA has no settings icon (where: apps/talos/site/src/components/organisms/TodayOverview.tsx:39)
- [2026-12-07 18:32] `planner` the state key semaine is already read by get_startup_context through its markdown field, and the spec draft did not mention it (where: apps/talos/MEMORY-CONTRACT.md:36)
- [2026-12-07 18:32] `planner` the operator's answer to Q1 named six screens; the seventh door the question listed, Réglages, got no answer (where: docs/features/talos/pwa-redesign-home-todo/spec/spec.md Q1)
- [2026-12-07 18:59] `api-impl` z.object({ compte: z.unknown() }) refused an object without the key compte (expected nonoptional, received undefined), so every meeting without compte was dropped (where: apps/talos/api/src/day-plan/day-plan.core.ts plannedMeetingSchema)
- [2026-12-07 18:59] `api-impl` the live seed placeholder accepts only {{day+N}}, so a todo overdue by a few days cannot be dated; the only overdue todo in dev is a1b2c3d4e5 of memory-seed.json, due 2026-10-07 (where: apps/talos/test/dev-database.setup.ts:17 DAY_PLACEHOLDER)
- [2026-12-07 18:59] `api-impl` Stryker kept two equivalent mutants on a link === undefined guard and on a ?? '' fallback before URL.canParse; z.url({ protocol }) on the raw value removed both (where: apps/talos/api/src/todos/todos.core.ts readReadyStep)
