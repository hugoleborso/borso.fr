# Plan: A day screen and a todo screen fed by what Talos plans

> Early quality check. Pair with [`../spec/spec.md`](../spec/spec.md). When a defect lands and a Dantotsu traces back here, the chain is visible: the plan either named the risk and we missed mitigating it, didn't name the risk at all (planning gap), or named it correctly and the defect comes from elsewhere.

Lot 1 of the talos redesign touches one workspace, `apps/talos` (`@borso-app/talos`). It adds three read slices to the API, one optional field to the agent's `todo.update`, two fields to `Todo`, and rebuilds « Jour » and Todo on them. The six doors of the old index move to « Mémoire », the scan line to Réglages. No table, no migration, no dependency.

Surface read this session from `apps/talos/package.json` and the code, not from the spec: Hono routers with `requireSession`, Zod parsers in `*.core.ts`, Drizzle behind `memory_state` and `memory_todo`, TanStack Query modules over the Hono client, React Router 7, i18next with `fr.json` only, Tailwind tokens in `site/src/styles/tokens.css`, Vitest projects `core` (jsdom, per-file 100 % on `*.core|utils|adapter|schema`) and `back-e2e` (local Postgres). Nothing contradicts the spec.

## Data shapes

Named before any code. The API types are inferred to the site through `AppRouter`, so the site never redeclares them.

| Shape | File | Fields |
|---|---|---|
| `Weather` | `domain/weather.core.ts` | `'green' \| 'orange' \| 'red'`, read from `vert`, `orange`, `rouge` by `readWeather(raw: unknown): Weather \| null`. Two API slices read it, so it sits in `domain/`. |
| `PlannedMeeting`, `DayPlan` | `api/src/day-plan/day-plan.core.ts` | as the spec's *In code* block. `parseDayPlan(raw: string \| null, today: string): DayPlan \| null` |
| `WeekVerdict`, `WeekDay`, `WeekLoad` | `api/src/week-load/week-load.core.ts` | as the spec. `parseWeekLoad(raw: string \| null, today: string): WeekLoad \| null` |
| `Topic`, `Topics` | `api/src/topics/topics.core.ts` | as the spec. `parseTopics(raw: string \| null): Topics` |
| `ReadyStep` | `domain/todo.core.ts` | `{ link: string; recap: string \| null }`, `readyStepSchema` |
| `Todo` | `domain/todo.core.ts` | gains `topic?: string`, `ready?: ReadyStep` on `todoSchema` |
| `todo.update` operation | `api/src/memory/memory-changes.schema.ts` | gains `extra?: [string, string][]`, each key and value matching `/^[^|\r\n]*$/` |
| `Today` | `api/src/today/today.service.ts` | trimmed to `pendingProposalCount`, `commitmentCounts`, `readyDraftCount`, `reconnectCount`, `lastRuns` |
| `ListedTodo<Todo>` | `site/src/components/organisms/todo-list.core.ts` | `Todo & { readonly list: TodoListName }`, the row of the merged list |
| `MomentGroup<Todo>` | `site/src/components/organisms/todo-moments.core.ts` | `{ moment: 'today' \| 'week' \| 'later' \| 'undated'; todos: Todo[]; openCount: number }` |
| `TopicGroup<Todo, Commitment>` | `site/src/components/organisms/todo-topics.core.ts` | `{ topic: Topic \| null; todos: Todo[]; awaited: Commitment[] }`, `null` for « Sans sujet » |
| `MatchedFocusItem` | `site/src/components/organisms/focus-topic.core.ts` | `{ item: FocusItem; topic: Topic \| null }` |
| `MemoryShortcut` | `site/src/components/organisms/memory-shortcuts.core.ts` | `{ key; to; icon: IconName; labelKey; subject? }`, and `selectShortcutCountLine(key, counts): { key: ParseKeys; values } \| null` |

## Files by layer

`(new)`, `(changed)` or `(deleted)`. Each new file carries `// @FollowsBlueprint <id>` with the id named here. A deletion is made once knip reports the file unused, never before.

**Domain**

- `domain/weather.core.ts` (new, `core-parse-untrusted`) and `domain/weather.core.test.ts` (new, `test-pure-unit`).
- `domain/todo.core.ts` (changed) and its test: `readyStepSchema`, `todoSchema` gains `topic` and `ready`.

**API**

- `api/src/memory/memory-files.core.ts` (changed) and its test: `STATE_FILES` maps `etat/aujourdhui.json`, `etat/semaine.json`, `etat/sujets.json`.
- `api/src/day-plan/day-plan.core.ts` (new, `core-parse-untrusted`), `day-plan.core.test.ts` (new), `day-plan.service.ts` (new, `service-read-model`), `day-plan.controller.ts` (new, `controller-guarded-router`), `day-plan.controller.test.ts` (new, `test-back-e2e`), `INVARIANTS.md` (new).
- `api/src/week-load/` the same five files and `INVARIANTS.md`.
- `api/src/topics/` the same five files and `INVARIANTS.md`.
- `api/src/app.ts` (changed): `.route('/api/day-plan', …)`, `/api/week-load`, `/api/topics`, chained in the one expression.
- `api/src/todos/todos.core.ts` (changed) and its test: `projectStoredTodo` reads `sujet`, `pret_lien`, `pret_recap` from `readStoredExtra`.
- `api/src/memory/memory-changes.schema.ts` (changed) and its test: `todo.update.extra`.
- `api/src/memory/memory-plans.core.ts` (changed) and its test: `planTodoUpdate` merges `extra` through a new `mergeTodoExtra(storedExtra: string, pairs): string`.
- `api/src/agent/agent.controller.test.ts` (changed): one case tags a seeded todo through `todo.update.extra` and reads it back through `GET /api/todos` with the same id; one case is refused for a `|`.
- `api/src/today/today.service.ts`, `today.core.ts`, `today.core.test.ts`, `today.controller.test.ts` (changed): the trimmed payload. `selectTodayTodos`, `selectUnclaimedCommitments`, `selectRecentActivity` (deleted with their cases). `readBrief` and `buildJournalPath` stay, `history` reads them.
- `api/src/relations/relations.core.ts` and its test (changed): `selectSoonBirthdays` deleted if knip reports it.
- `api/src/todos/INVARIANTS.md`, `api/src/memory/INVARIANTS.md`, `api/src/focus/INVARIANTS.md` (changed).

**Site, query layer**

- `site/src/lib/queries/day-plan.queries.ts`, `week-load.queries.ts`, `topics.queries.ts`, `focus.queries.ts` (new, `query-module`). Each `useX()` throws `ApiError` on a non-ok answer, like `useFreshness`.
- `site/src/lib/queries/today.queries.ts` (changed): `useUpdateFocus` deleted.
- `site/src/lib/queries/todos.queries.ts` (changed): `takeOverviewSnapshot`, `updateOverviewTodos`, `rollBackOverview` and the `overviewIndex` variable deleted, since `/today` no longer carries todos.
- `site/src/lib/queries/mutation-toasts.core.ts` and its test (changed): `FOCUS_SAVED_TOAST` deleted.

**Site, pure files** (each with a sibling test at 100 %, `test-pure-unit`)

- `site/src/lib/calendar-day.utils.ts` (changed): `formatDayLetter`, `formatDayNumber`, `selectWeekEnd(isoDay)` (the Sunday on or after it).
- `components/organisms/day-plan.core.ts` (new, `core-view-projection`): `selectNextMeetingThatMatters(plan, now)`, `countOtherMeetings(plan)`, `readWrittenTime(startsAt)` (the `HH:mm` written after the `T`, no time zone conversion), `selectDayTodos(plan, personalTodos)`.
- `components/organisms/week-load.core.ts` (new, `core-view-projection`): `selectBarFillRatio(hours)` (`min(hours / 8, 1)`, `FULL_DAY_MEETING_HOURS = 8`), `selectVerdictLabelKey`, `selectLoadLabelKey`, `describeMeetingHours`.
- `components/organisms/weather-words.core.ts` (new, `core-decision`): `Weather` to its words key and to its token class, `null` to the neutral dot.
- `components/organisms/focus-topic.core.ts` (new, `core-view-projection`): `matchFocusTopics(items, topics)` with `foldForSearch(title.trim())`, `selectTopicOpenTodos(topicPage, todos)`.
- `components/organisms/todo-moments.core.ts` (new, `core-view-projection`): `groupTodosByMoment(todos, today)` with the done rule of D2.7.
- `components/organisms/todo-topics.core.ts` (new, `core-view-projection`): `groupTodosByTopic(todos, topics, awaitedCommitments, compare)`.
- `components/organisms/memory-shortcuts.core.ts` (new, `core-decision`): `MEMORY_SHORTCUTS` and `selectShortcutCountLine`.
- `components/organisms/todo-list.core.ts` (changed): `mergeTodoLists(mainTodos, workTodos)`. `TodoFilter`, `TODO_FILTERS`, `selectVisibleTodos`, `TodoListChoice` and its five selectors deleted.
- `components/organisms/today-agenda.core.ts` (changed): keeps `selectMeanderLane`, `selectMeanderTone`, `selectStationEmphasis`, and gains `selectMomentTone(moment)` and `selectTodoEmphasis(status)`. `buildAgenda`, `keepDueByToday`, `splitAwaitedCommitments`, `countOverdueTodos`, `describeAgendaDay`, `selectOverdueDay`, `locateAgendaRow` deleted with `TodayAgenda`.

**Site, atoms and molecules**

- `components/atoms/Icon.tsx` (changed): `repeat: Repeat`.
- `components/atoms/BottomSheet.tsx` (new, `ref-callback-browser-api`, after `apps/borsouvertures/site/src/components/atoms/Modal.tsx`): a native `<dialog>` opened with `showModal()` in a ref callback, so Escape and the focus trap come from the browser. A click whose target is the dialog itself closes it (the scrim). A « Fermer » button. `BottomSheet.test.tsx` (new, `test-component-render` with `test-jsdom-gap-stub`, since `scripts/vitest-jsdom-missing-apis.js` stubs no `showModal`).
- `components/atoms/WeatherDot.tsx` (new, `atom-plain`).
- `components/molecules/TodoRow.tsx` and `TodoRow.test.tsx` (changed): props `tags` (« taff », « prêt », as `Chip`), `notes` (the topic title, the overdue line), `readyRecap`, `readyLink`. The ready link renders as a sibling of the text `<button>`, inside the swipe layer, with `onPointerDown` stopping propagation so it neither checks nor opens.
- `components/molecules/AwaitedStationRow.tsx` (new, `molecule-presentational`): a `Link` row on the rail with a dashed station.
- `components/molecules/NextMeetingCard.tsx`, `WeekDayColumn.tsx`, `FocusRow.tsx`, `ShortcutTile.tsx` (new, `molecule-presentational`).
- `components/molecules/IndexTile.tsx`, `ActivityRow.tsx`, `FocusItemCard.tsx`, `InstallHint.tsx` (deleted once knip reports them).

**Site, organisms**

- `TodayOverview.tsx` (changed, `organism-shell`): header, `NextMeeting`, the `SegmentedFilter` toggle held in `useState`, `DayTodos` or `WeekLoadPanel`, `WeekFocus`. It owns no query, so each block fails alone (X2).
- `DayHeader.tsx`, `NextMeeting.tsx`, `DayTodos.tsx`, `WeekLoadPanel.tsx`, `WeekFocus.tsx`, `FocusTopicSheet.tsx`, `WeekDaySheet.tsx` (new). The query owners follow `organism-query-owning`, the ones that check todos `organism-mutation-panel`.
- `ListedTodoRow.tsx` (new, `organism-mutation-panel`): one `TodoRow` wired to `useUpdateTodo(list)`, `useDeleteTodo(list)`, the detail route and the action sheet of its own list. « Jour », both Todo views and the focus sheet reuse it.
- `TodoBoard.tsx` (changed): title, toggle, one scrolling list container, `TodoQuickAdd list="main"`. `TodoMoments.tsx`, `TodoTopics.tsx` (new).
- `MemoryShortcuts.tsx` (new, `organism-query-owning`, `useToday` and `useRecurringTasks`), mounted by `BrainSearch.tsx` (changed) under the Graphe and Index tiles.
- `ScanSettings.tsx` (new, `organism-query-owning`, `useToday`), mounted first by `SettingsOverview.tsx` (changed).
- Deleted once knip reports them: `TodayIndex.tsx` and test, `TodayAgenda.tsx`, `TodayAwaited.tsx` and test, `TodayBirthdays.tsx`, `TodayBrief.tsx`, `today-brief.core.ts` and test, `TodayFocus.tsx`, `FocusEditor.tsx`, `focus-editor.core.ts` and test, `TodayActivity.tsx` and test, `NotificationsPrompt.tsx`, `notifications-offer.core.ts` and test, `TodoListSection.tsx`, `site/src/lib/todo-list-choice.adapter.ts` and test.

**Site, i18n, styles, tests**

- `site/src/i18n/fr.json` (changed): new keys under `today.*`, `week.*`, `focus.*`, `todo.moment.*`, `todo.topic.*`, `todo.tag.*`, `memory.shortcuts.*`, `settings.scan.*`, with `_one` and `_other` where a count shows. Keys of the deleted components removed.
- `site/src/styles/tokens.css` (changed): `--color-weather-green`, `--color-weather-orange`, `--color-weather-red`, each one `light-dark()`. Candidates measured this session against `surface`: green `#3f5b2b` / `#a9c98a` (6.24 and 9.0 to 1), orange `#c06a1c` / `#f0a656` (3.22 and 8.12), red `#7c1d2c` / `#ef7166` (8.27 and 5.7).
- `site/src/styles/weather-tokens.test.ts` (new): reads `tokens.css` like `SpinningCoin.test.tsx` does and fails when a weather token is under 3 to 1 against `surface` on either side.
- `site/src/App.test.tsx`, `App.todo.test.tsx`, `App.memory.test.tsx` (changed): the « Jour », Todo, « Mémoire » and Réglages cases rewritten on the new screens.

**Seeds and documents**

- `test/dev-live-seed.json` (changed): the synthetic states and todos the spec's *Test strategy* lists. No change to `test/memory-seed.json`, which other suites assert on. Controller tests write their own states with `writeMemory`.
- `VOCABULARY.md`, `CONTRAT.md`, `MEMORY-CONTRACT.md`, `DESIGN.md` (changed).

## How each spec decision becomes code

| Spec ref | Decision | Where it lands | Self-check |
|---|---|---|---|
| Data shape, A1 | Three states read through `readContentFile` | `memory-files.core.ts` `STATE_FILES`, then `readDayPlan`, `readWeekLoad`, `readTopics` each call `readContentFile('etat/<name>.json')` | `grep -rn "etat/aujourdhui.json\|etat/semaine.json\|etat/sujets.json" apps/talos/api/src --exclude='*.test.ts'` prints `STATE_FILES` and the three services, nothing else (base prints nothing) |
| A2 | Stale or invalid day plan is `null` | `parseDayPlan(raw, formatParisDate(now))` compares `date` to today | `day-plan.core.test.ts` has the four cases (missing, not JSON, no valid date, other day) |
| A3 | Meeting and task cleaning | `readPlannedMeeting` in `day-plan.core.ts`, with `z.iso.datetime({ offset: true })` for `debut` | core test drops a meeting with `debut` `2026-12-07T14:00:00` (no offset) |
| A4 | Week out of `du`..`au` is `null` | `parseWeekLoad(raw, today)` | core test with today equal to `du`, to `au`, one day before, one after |
| A5 | Week cleaning, days sorted | `readWeekDay`, `readWeather` | core test |
| A6 | Topics cleaning, `.md` dropped | `readTopic` uses `stripMarkdownExtension` from `domain/markdown-page.core.ts` | core test with `engagements/x.md` |
| A7 | `topic` and `ready` projected, safe link | `projectStoredTodo` in `todos.core.ts`, `URL.canParse` then protocol in `['http:', 'https:']` | `todos.core.test.ts` has `javascript:alert(1)`, `ftp://x`, a relative path, duplicate keys |
| A8 | No PWA write | No `post`, `put`, `patch` in the three controllers | `grep -n "\.post\|\.put\|\.patch" apps/talos/api/src/{day-plan,week-load,topics}` prints nothing; each controller test asserts 404 on POST, PUT, DELETE like `freshness.controller.test.ts` |
| A9 | `/today` trimmed | `today.service.ts` | `grep -rln "soonBirthdays" apps/talos/api apps/talos/site/src apps/talos/CONTRAT.md` prints nothing (base prints 6 files; `apps/talos/dist` is build output and is left out) |
| A10 | `todo.update.extra` merges | `mergeTodoExtra` in `memory-plans.core.ts`, called by `planTodoUpdate` only when `operation.extra !== undefined` | `memory-plans.core.test.ts` covers replace in place, append, empty value removes, untouched pairs kept in order; the agent controller case reads the same id back |
| A11 | `|` and line breaks refused | `todoExtraPairSchema` in `memory-changes.schema.ts` | `memory-changes.schema.test.ts` refuses `['pret_recap', 'a \| b']` and `['pret_recap', 'a\nb']` |
| H1.1 | Header with place, long date, settings icon kept | `DayHeader.tsx` (`useDayPlan`, falls back to `toIsoDay(new Date())`) | `App.test.tsx` case finds the place, the date and `href="/settings"` |
| H1.2 to H1.4 | Next meeting that matters, `+N` line | `selectNextMeetingThatMatters`, `countOtherMeetings`, `readWrittenTime`, key `today.meeting.others_one/_other` | core tests with a fixed `now`, including a counted meeting already past |
| H1.5, H1.6 | Card is an in-app link only with `prepPage` | `NextMeetingCard.tsx` renders a `Link` to `buildPageHref(prepPage)` with the `chevron`, else a `div` | component case asserts no `target` attribute and no `external` icon |
| H1.7, H1.8 | Two empty sentences | `NextMeeting.tsx` | `App.test.tsx` cases with the state absent and with every meeting past |
| H2.1 | Toggle resets on every visit | `useState('today')` in `TodayOverview.tsx`, no storage, no URL | `grep -n "Storage\|searchParams" TodayOverview.tsx` prints nothing |
| H2.2, H2.3 | Three todos of `todoIds`, personal list only | `selectDayTodos(plan, useTodos('main').data.items)`, max `DAY_TODO_LIMIT = 3` | core test with an unknown id, a done todo, four ids |
| H2.4 | Meander and rings | `DayTodos.tsx` passes `selectTodoEmphasis(selectDueStatus(...))` and the rail | `App.test.tsx` finds the rail and the ring class |
| H2.5 | Same row, same mutations | `ListedTodoRow` with `list="main"` | `App.test.tsx` checks a day todo and sees the PATCH on `/api/todos/<id>` |
| H2.6, D4.1 to D4.3 | Tags and ready line | `TodoRow` props, `ListedTodoRow` passes `readyRecap` and `readyLink` only when `showsReadyDetail` (Todo screen and focus sheet) | `TodoRow.test.tsx`: the link is not inside the `button`, a click on it calls neither `onToggle` nor `onOpen` |
| H2.7 | Two empty sentences | `DayTodos.tsx` | `App.test.tsx` cases |
| H3.1, H3.2 | Score, verdict, advice, deadlines | `WeekLoadPanel.tsx`, keys `week.verdict.*`, `week.deadlines_one/_other` | case with `note` absent |
| H3.3, H3.4 | Columns and bar scale | `WeekDayColumn.tsx`, `selectBarFillRatio` written as an inline `style={{ height: '<ratio * 100>%' }}` on the fill, colour by token class | core test at 0, 4, 8, 12 hours and a negative value already zeroed by the API |
| H3.5, X3 | Weather tokens, 3 to 1 | `tokens.css`, `weather-tokens.test.ts` | the test fails on a planted `#ffffff` (planted once by the implementer, then reverted) |
| H3.6, H3.7 | Today outlined, accessible name | `WeekDayColumn` `aria-label` built from `formatLongDay`, `describeMeetingHours`, `selectLoadLabelKey` | component case reads the name |
| H3.8, H3.9 | Day sheet, three closes, one sheet | `WeekDaySheet.tsx` on `BottomSheet`. `WeekLoadPanel` holds `openDay: string \| null`, so one sheet at most | `BottomSheet.test.tsx` closes on the button, a click on the dialog, a `cancel` event |
| H3.10 | No week sentence | `WeekLoadPanel.tsx` | `App.test.tsx` case |
| H4.1, H4.2 | Focus rows | `WeekFocus.tsx` (`useFocus`, `useTopics`), `FocusRow.tsx`, `slice(0, 3)` after filtering empty titles | case with an empty title |
| H4.3 | Match by folded title | `matchFocusTopics` | core test « Revue Atlas » against « revue atlas », « Révue Atlas » and « Revue Atlas 2 » |
| H4.4, H4.5 | Focus sheet with open todos of both lists | `FocusTopicSheet.tsx`, `selectTopicOpenTodos(page, mergeTodoLists(main, work))` | `App.test.tsx` opens the sheet and checks a work todo through `/api/work-todos` |
| H4.6 | No focus sentence | `WeekFocus.tsx` | case |
| H5.1, H5.2, D1.5, M5 | No page scroll at 375 by 812 | `TodayOverview` lays out as a flex column whose height is `100dvh` minus the tab bar and safe areas, with no child taller than the rest; `TodoBoard` the same with the list in `min-h-0 flex-1 overflow-y-auto` | `/visual-validation` reads `scrollHeight <= innerHeight` in both modes; gate 4 below |
| H5.3 | Tab bar unchanged | `AppShell.tsx` untouched | `git diff --stat origin/main -- apps/talos/site/src/components/organisms/AppShell.tsx` prints nothing |
| H5.4 | French only | `fr.json` | `grep -rnP "[«»éèàç]" <new .tsx files>` prints nothing |
| H6.1, H6.3 | Removed blocks, focus read only | the deletions listed above | `grep -rln "FocusEditor\|TodayIndex\|NotificationsPrompt\|useUpdateFocus" apps/talos/site/src` prints nothing (base prints 7 files) |
| H6.2, M1 to M4, M6 | Six doors in « Mémoire » | `MEMORY_SHORTCUTS`, `selectShortcutCountLine`, `MemoryShortcuts.tsx`, `ShortcutTile.tsx` | core test: each count is `null` while its data is `undefined`; `App.memory.test.tsx` follows each tile's `href` |
| R1, R2 | Scan line in Réglages | `ScanSettings.tsx` wraps the existing `ScanStatus` | `App.test.tsx` settings case finds the scan pill above « Passkeys » |
| D1.1 to D1.4 | Toggle, no filters, quick add personal, merged list with « taff » | `TodoBoard.tsx`, `mergeTodoLists` | `grep -rn "talos.todo-list-choice" apps/talos/site/src` prints nothing (base prints the adapter, its test and `App.todo.test.tsx`); `/work-todos` still answers by `App.tsx` line 85, untouched |
| D1.6 | Gestures kept | `TodoRow` press handlers unchanged | `TodoRow.test.tsx` existing swipe cases still pass |
| D1.7 | One list fails alone | `TodoBoard` renders `QueryState` per failed list and merges what loaded | `App.todo.test.tsx` case with `/api/work-todos` answering 500 |
| D2.1 to D2.7 | Moment groups and done rule | `groupTodosByMoment(todos, today)`, `selectWeekEnd`, `selectMomentTone` | core test with today a Wednesday and a Sunday, a todo done today and one done yesterday |
| D3.1 to D3.7 | Topic groups, awaited commitments, « Sans sujet » | `groupTodosByTopic`, awaited list from `useOpenCommitments()` filtered on `direction === 'awaited'` | core test: path skipped (D3.4), commitment named by no topic lands in « Sans sujet » (D3.5), no state (D3.7) |
| X1, X2 | Sentences, per-block failure | one query per block, `QueryState` inside the block | `App.test.tsx` case with `/api/week-load` answering 500 still shows the meeting card |
| X4 | Synthetic data | seed and tests | review of the diff for names outside the existing seed vocabulary (Acme, Alice Martin, Atlas) |
| V1 to V4 | Vocabulary and contracts | `VOCABULARY.md`, `INVARIANTS.md` files, `CONTRAT.md` §`/today` (line 242) and « Aujourd'hui » (line 361), `MEMORY-CONTRACT.md` table `memory_state` (line 36) and `todo.update` (line 163) | `grep -n "aujourdhui\|pret_lien" apps/talos/MEMORY-CONTRACT.md` prints both |
| V5 | `docs/formats-pwa.md` of the talos repository | (out of scope) the owner relays it | listed under *Before merge* of the pull request |
| Out of scope | Propose tab, Focus screen, graph, writing the states, English | (out of scope) | none of `focus_candidats`, `en.json` appears in the diff |
| Pattern coherence | Two sheet mechanisms | `ActionSheet` keeps its external store, since any long press anywhere opens it. The new `BottomSheet` is local to its block and uses `<dialog>`, which gives Escape and the focus trap without `useEffect`. Moving `ActionSheet` onto it is not this lot | one `role="dialog"` at a time in `App.test.tsx` sheet cases |
| Pattern coherence | One todo grouping | `buildAgenda` and `selectVisibleTodos` are deleted, `groupTodosByMoment` replaces both | `grep -rn "buildAgenda\|selectVisibleTodos" apps/talos/site/src` prints nothing |
| Pattern coherence | Device storage of the list choice dropped | the `chore:` or `refactor:` commit that deletes `todo-list-choice.adapter.ts` names the property it drops: the Todo screen no longer reopens on the list chosen last | commit message review |

## Risk register

| Risk | Severity | Mitigation in plan | Detection if it slips |
|---|---|---|---|
| A stale day plan shows yesterday's meetings | high | `parseDayPlan` compares `date` to `formatParisDate(now)` on the server | `day-plan.core.test.ts` other-day case; the controller test seeds yesterday's date and expects `{ plan: null }` |
| The ready link carries `javascript:` | high | protocol allow-list in `projectStoredTodo`; the site renders only what the API sent | `todos.core.test.ts` case; the Stryker run of the pre-push hook on `todos.core.ts` |
| `todo.update.extra` changes a todo's id or drops its other pairs | high | `planTodoUpdate` spreads `existing`, only `extra` is rewritten, through `mergeTodoExtra` | `memory-plans.core.test.ts` and the agent controller case read the same id back with the old pairs |
| A `|` in a value corrupts the todo line written by `formatStoredTodoLine` | medium | A11 refuses it at the schema; `todo.add.extra` keeps its current schema, since its values come from lines already split on `|` | `memory-changes.schema.test.ts` |
| An `extra` key equal to a known attribute (`fait`, `échéance`) writes it twice on the line | low | not mitigated in this lot; `todo.add.extra` has the same hole today | `formatStoredTodoLine` output in `GET /api/agent/export`; revisit if the agent ever sends one |
| The new `semaine` without `markdown` makes the assistant's `week` section print raw JSON | low | `renderWeekLines` already falls back to the JSON (`memory-context.core.ts:175`) | `get_startup_context` with `section: week` on the preview |
| `/today` trimmed while an optimistic update still writes a removed field | medium | `todos.queries.ts` loses its overview code; `drafts.queries.ts` and `proposals.queries.ts` touch only kept fields | typecheck fails on any write to a removed field, since `TodayResponse` is inferred |
| A page scrolls at 375 by 812 once real data is longer than the seed | medium | one line titles with `truncate`, three todos at most, three focus rows at most, the sheet's list scrolls inside the sheet | gate 4; `/visual-validation` H5.1, D1.5, M5 |
| `100dvh` layout breaks under the iOS toolbar or the safe areas | medium | height from `100dvh` minus the tab bar's `5rem` and `env(safe-area-inset-*)`, the same terms `AppShell` already uses | `scripts/phone.sh` screenshots in `/visual-validation`; a device-only check is listed as a gap under *Validation* |
| A link inside the row button, or a tap on the link that checks the todo | medium | the link is a sibling of the button and stops the pointer event | `TodoRow.test.tsx` asserts the DOM and the callbacks |
| Per-row `useUpdateTodo` instances lose the undo toast's target | low | each `ListedTodoRow` owns its mutation, the toast closes over that instance, as `TodoListSection` did per list | `App.todo.test.tsx` checks, then taps « Annuler », and sees the reversal PATCH |
| `showModal` missing in jsdom fails every sheet test | low | `test-jsdom-gap-stub` in `BottomSheet.test.tsx` and the App tests that open a sheet | the tests fail loudly with `showModal is not a function` |
| The tool list grows past its budget | low | `todo.update` gains `,extra?` in the catalogue, 7 characters (catalogue measured at 1,483 characters this session) | gate 3, `tool-budget.test.ts` |
| The dev seed's 23:30 meeting is written `+01:00` and reads as after midnight in summer time | low | the offset is the winter one, and this lot is validated in December | `/visual-validation` H1.3 before 23:30 |
| knip leaves a dead file, or a deletion removes something still used | low | delete only what knip reports, after the new screens compile | pre-push knip, typecheck |

## Code-quality self-check

- [ ] Type assertions are only `as const` and `as unknown`.
- [ ] No `any`.
- [ ] No abbreviations or one-letter locals outside trivial loop indices.
- [ ] Magic numbers and strings extracted to named constants (`FULL_DAY_MEETING_HOURS`, `DAY_TODO_LIMIT`, `FOCUS_ROW_LIMIT`, the French state keys as `*_FIELD` constants like `freshness.core.ts`).
- [ ] No prose comments. `borso/no-comments` refuses every comment a machine does not read, so the why goes in a name or the commit message.
- [ ] Function names describe the result, not the mechanism.
- [ ] Conventional-commit scope is `talos` for every commit of this lot.
- [ ] Every pure file the lot adds or changes ends in `.core.ts` or `.utils.ts`, with a sibling test at 100 % on the four axes, and survives Stryker.
- [ ] No `useEffect`. The sheets open through a ref callback, the toggles are `useState`.
- [ ] Every visible string goes through `t()` and a key of `fr.json`.
- [ ] No colour outside `tokens.css`; layout classes mobile first.
- [ ] Each new file in `apps/` carries `// @FollowsBlueprint <id>` from the list above.
- [ ] Names follow `VOCABULARY.md`: **topic**, never subject, for a « sujet »; **day plan**, **week load**, **ready step**.
- [ ] A `.core.ts` imports no React, no query hook, no `Date.now()`; `now` and `today` are parameters.

## Pre-flight gates

Run, in order, before push. Gates 1 and 3 were run on the base this session as a stub of the feature's code. The build passed in 8.2 s. The three e2e files passed, 12 tests (`freshness.controller.test.ts`, `tool-budget.test.ts`, `today.controller.test.ts`).

1. `pnpm --filter @borso-app/talos build`.
2. `pnpm --filter @borso-app/talos run test:e2e api/src/day-plan/day-plan.controller.test.ts api/src/week-load/week-load.controller.test.ts api/src/topics/topics.controller.test.ts api/src/today/today.controller.test.ts api/src/todos/todos.controller.test.ts api/src/agent/agent.controller.test.ts`.
3. `pnpm --filter @borso-app/talos run test:e2e api/src/mcp/tool-budget.test.ts`, which holds the tool list under 10,000 characters.
4. `scripts/dev-server.sh start talos`, then `agent-browser set viewport 375 812`, and on `/`, on `/` with « Semaine » selected, on `/todos` and on `/brain`, `agent-browser eval "(() => { const m = document.querySelector('main'); return document.scrollingElement.scrollHeight <= innerHeight && m.scrollHeight <= m.clientHeight; })()"` answers `true` on each, and `agent-browser errors` prints nothing. On `/todos` the list container scrolls instead, which the same eval confirms by `scrollHeight > clientHeight` on it once the seed holds more rows than fit.
5. The greps of the table above that say « prints nothing », run once on the branch.
6. `/visual-validation docs/features/talos/pwa-redesign-home-todo/spec/spec.md`.
7. `/technical-validation docs/features/talos/pwa-redesign-home-todo/spec/spec.md`.
8. human: the owner confirms, after merge, that `docs/formats-pwa.md` of the talos repository describes `pret_lien`, `pret_recap` and `todo.update.extra` (V5). It goes in the pull request's *Before merge* block, not in a backlog file, since it is a message he relays, not a right this repository lacks.

## Open questions / unknowns

- None blocks `/implementation`. One decision taken in the spec on evidence rather than an explicit answer: Réglages keeps its only door, the settings icon on the « Jour » header (H1.1), since the owner's Q1 answer named six screens and not the seventh. Reversing it is one line in `DayHeader.tsx`.

## Missing technical skills

- A layout skill for a screen that must not scroll above a fixed tab bar on iOS (`100dvh`, safe areas, a list that scrolls inside a flex column). Three talos screens now need it.
- A `/dialog` skill for the native `<dialog>` sheet and its jsdom stub, now used by two apps.
