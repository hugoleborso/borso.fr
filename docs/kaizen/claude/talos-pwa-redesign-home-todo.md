# Friction log of claude/talos-pwa-redesign-home-todo

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-07 18:10] `spec-writer` brief asks visible text in fr and en; talos declares ONLY_LOCALE fr and has no en.json (where: apps/talos/site/src/i18n/i18n.setup.ts:5)
- [2026-12-07 18:10] `spec-writer` todo extra is [string,string] pairs and todo.update takes no extra; formats-pwa.md gives extra.pret as an object {lien, recap} (where: apps/talos/api/src/memory/memory-changes.schema.ts:146-155)
- [2026-12-07 18:10] `spec-writer` focus.replace items are {title, why, horizon}; focus_candidats carry sujet, so a focus item cannot name its subject (where: apps/talos/api/src/memory/memory-changes.schema.ts:157-168)
- [2026-12-07 18:10] `spec-writer` the only link to /settings is the today header; the mockup homeA has no settings icon (where: apps/talos/site/src/components/organisms/TodayOverview.tsx:39)
