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
- [2026-12-07 19:10] `hook:subagent-no-staging` a subagent ran a git command that writes the shared index (where: Bash cd /home/user/borso.fr/apps/talos/site/src/components/organisms && python3 - <<'EOF' p='TodoTopics.tsx' s=open(p).read() old=s[s.index(" {groups.map((group) => (\n <section key={group.topic?.page ?? ')
- [2026-12-07 19:26] `site-impl` reported apps/talos/site/src/components/organisms/today-agenda.core.ts as having no caller while five untracked new files import it; the script lists files with git ls-files --cached (where: scripts/check-pure-modules-have-callers.sh)
- [2026-12-07 19:26] `site-impl` printed 'already runs' and served the old seed: /api/day-plan answered {plan:null} although dev-live-seed.json holds aujourdhui; a stop then start replayed the seed (where: scripts/dev-server.sh start talos)
- [2026-12-07 19:26] `site-impl` jsx-a11y refused a click handler on the dialog for the scrim tap; the plan named that mechanism, the sheet uses a scrim button inside the dialog instead (where: apps/talos/site/src/components/atoms/BottomSheet.tsx onClick on <dialog>)
- [2026-12-07 19:34] `technical-validator` oxlint printed no line at all on a clean run of 105 files, no summary, only the exit code 0 tells it ran (where: pnpm exec oxlint --type-aware <changed files>)
- [2026-12-07 19:48] `fix-r1` one added import line put the file at 301 lines and oxlint max-lines (300) refused it; the locking read moved to memory.repository.ts to keep the import count (where: apps/talos/api/src/memory/memory-record-operations.service.ts:322)
- [2026-12-07 19:48] `fix-r1` runWithWritesToTableHeld and its lock-waiter poll were absent in talos; copied from apps/banana-rush/test/database-utils.ts, the fourth app copy after banana-rush, last-loop-lepin and pragma (where: apps/talos/test/database-utils.ts)
