# Technical validation — PWA redesign lot 1, Jour home and Todo

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: [`../plan/plan.md`](../plan/plan.md)
- Branch: claude/talos-pwa-redesign-home-todo
- Base: a10eba172a341bcbf486d420c92396ff262af8c9
- Run at: 2026-12-07T20:15:39Z
- Round: 1
- Reviewed: 6ebe73b68bb4947746fee4e40fb975fde471ea51
- Touched workspaces: @borso-app/talos

Scope. The base is the commit after technical round 2 passed (`fa774674 docs(talos): technical validation round 2 passes` sits on top of it). So `a10eba17...HEAD` holds one code commit, `6ebe73b6 fix(talos): an unreadable memory state reads as missing, not as a 500`, plus two validation reports, a screenshot and kaizen lines. That commit answers visual validation row 73 (X1 / A2, `memory_state.aujourdhui = 'not json{'` → `GET /api/day-plan` 500). The rows below cover the spec claims that commit touches (A1, A2, A4, A6, X1). Every other spec row was read by the earlier technical reports `technical-validation-2026-12-07-1928.md` and `-1949.md` and is not re-walked here. No merge commit sits above the base (`git rev-list --merges` printed nothing). Tests and probes ran in the working tree at the reviewed SHA. Pure deferrals skipped: the *Out of scope* paragraph.

0 use cases routed to /visual-validation; out of scope for this report. The only spec claim this diff touches that a browser shows (X1's sentences on screen) was already graded by visual row 72/73, and the server half is graded here.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | A2 | "The day plan answers `{ plan: null }` when the state is missing, is not JSON, …" | apps/talos/api/src/memory/memory-files.core.ts:63-77, memory-files.service.ts:51-53, day-plan.service.ts:13 | `try { return renderStateFile(JSON.parse(text ?? 'null')); } catch { return null; }` and `if (file !== null) rendered.set(state.key, file);`, so a non-JSON row is absent from the map, `readMemoryFile` answers `null`, and `parseDayPlan(await readContentFile(DAY_PLAN_PATH), …)` gets `null` as for a missing state | PASS |
| A02 | A4 | "`GET /api/week-load` answers `{ week: null }` when the state is missing or unreadable" | week-load.service.ts:13 through the same `renderStates` | `return renderReadableStates(await listStates(keys));` (memory-files.service.ts:52). A non-JSON `semaine` now reads as missing, where before the shared `new Map(states.map(… decodeJsonText(state.value) …))` threw | PASS |
| A03 | A6 | "`GET /api/topics` answers `{ generatedAt: null, topics: [] }` when the state is missing or unreadable" | topics.service.ts:8 through the same `renderStates` | same line as A02 | PASS |
| A04 | X1 | "Every empty or stale case renders a sentence, never a crash" | memory-files.service.ts:51-53 | the throwing `renderStateFile(decodeJsonText(state.value))` is removed from the batch, so one unreadable state no longer fails every state read in the same `readMemoryFiles` call | PASS |
| A05 | A1 | The three states are read "through `readContentFile`" | day-plan.service.ts:13, week-load.service.ts:13, topics.service.ts:8 | `parseDayPlan(await readContentFile(DAY_PLAN_PATH), …)`; the fix keeps that path and changes only the state renderer | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware apps/talos/api/src/memory/memory-files.core.test.ts apps/talos/api/src/memory/memory-files.core.ts apps/talos/api/src/memory/memory-files.service.ts` | exit 0, no output | PASS |
| B02 | Names carry intent, no abbreviations or one-letter locals, function names describe the result | read in full | `renderStoredState`, `renderReadableStates`, `rendered`, `file`, `state`; none abbreviated | PASS |
| B03 | Magic numbers and strings are named | read in full | only `'null'` as the JSON text of an absent value, unchanged from `decodeJsonText` (memory-changes.core.ts:159); `JSON_INDENTATION` reused | PASS |
| B04 | No assertion beyond `as const` / `as unknown`, no `any` | `grep -nP '\bany\b\|\bas (?!const\|unknown)'` on the three files | only English prose in test names ("reads %s as a %s") | PASS |
| B05 | `noUncheckedIndexedAccess` honoured | read in full | no indexed access added; iteration is `for (const state of states)` | PASS |
| B06 | `useEffect` is a smell | `grep -nE '\buseEffect\('` | none found (API files only) | PASS |
| B07 | Standards checklist, 03-typing: "a derived type is derived, so a row type comes from `$inferSelect` … rather than being written out by hand beside the thing it mirrors" | read in full | `export interface StoredState { readonly key: string; readonly value: string \| null; }` at apps/talos/api/src/memory/memory-files.core.ts:58-61 mirrors `memoryStateTable` (`value: text('value').notNull()`, memory-records.schema.ts:92) by hand, and widens `value` to `null`, which the column never holds. The neighbouring `memory-plans.core.ts:9-11` derives with `typeof memoryTodoTable.$inferSelect`. The call site still type-checks structurally, so nothing breaks at runtime. Introduced: this branch; Fix size: one file | FAIL (non-blocking) |
| B08 | Standards checklist, 01-naming: a file name says what it holds, `.core` vs `.utils` choice, verb promises | read in full | the pure parser lives in `memory-files.core.ts` beside `renderStateFile`; `render…` returns the rendered text map it names | PASS |
| B09 | Standards checklist, 01-naming: a comment documents what the code cannot say | read in full | no comment added | PASS |
| B10 | Standards checklist, 10-testing: a test name states the behaviour and the condition | memory-files.core.test.ts:73 | `it('renders each readable state and leaves an unreadable one out, as if it were missing', …)` | PASS |
| B11 | Standards checklist, 01-naming: `VOCABULARY.md` / `INVARIANTS.md` still true | `grep -n -iE 'state\|json' apps/talos/api/src/memory/INVARIANTS.md`, `apps/talos/VOCABULARY.md:113,125,137` | no file changed; the vocabulary entries ("read from the memory state `aujourdhui`") stay true | PASS |
| B12 | Standards checklist, 04-backend: a repository returns rows | memory-files.service.ts:52 | `listStates` (memory.repository.ts:284) still returns `$inferSelect` rows; the projection sits in the core file | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/talos | `pnpm --filter @borso-app/talos exec vitest run --project core --changed $(git rev-parse a10eba17…) --coverage --reporter=verbose` | 0. 1 file, 13 tests, `api/src/memory/memory-files.core.test.ts` named; `memory-files.core.ts` 100 % statements, branches, functions, lines | PASS |
| C02 | @borso-app/talos | `pnpm --filter @borso-app/talos run test:e2e --changed $(git rev-parse a10eba17…) --reporter=verbose` | 0. 31 files, 235 tests, including `day-plan.controller.test.ts`, `week-load.controller.test.ts`, `topics.controller.test.ts`, `freshness`, `relations`, `recurring-tasks`, `history` | PASS |
| C03 | @borso-app/talos | `scripts/mutate-changed.sh $(git rev-parse a10eba17…) apps/talos` | 0. "Final mutation score of 100.00 is greater than or equal to break threshold 100", 0 survived | PASS |
| C04 | @borso-app/talos | every `*.utils.ts` has a sibling `*.utils.test.ts` | loop over `git ls-files '*.utils.ts'` printed no missing test | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | A2: a day plan state that is not JSON reads as no plan (reader half) | `it('renders each readable state and leaves an unreadable one out, as if it were missing')` at apps/talos/api/src/memory/memory-files.core.test.ts:73, input `{ key: 'etat/aujourdhui', value: 'not json{' }`, assertion `expect([...rendered]).toEqual([['etat/semaine', …], ['etat/vide', 'null']])` at :79 fails if the non-JSON row is kept or if it throws | PASS |
| D02 | A2: an absent file reads as no plan (parser half the reader now feeds) | `it('answers no plan when the state is missing, not JSON, undated or of another day')` at apps/talos/api/src/day-plan/day-plan.core.test.ts:48, `expect(parseDayPlan(null, TODAY)).toBeNull();` at :49 | PASS |
| D03 | A4 / A6: a non-JSON `semaine` or `sujets` reads as missing | same reader test as D01 (`etat/aujourdhui` row is left out while `etat/semaine` is kept, so a per-state rather than per-batch outcome is asserted); parser half at week-load.core.test.ts:54-55 `expect(parseWeekLoad(null, TODAY)).toBeNull();` | PASS |
| D04 | X1: one unreadable state does not take down the others read in the same call | memory-files.core.test.ts:79, the readable `etat/semaine` survives beside the unreadable `etat/aujourdhui` in one `renderReadableStates` call | PASS |
| D05 | Absent value keeps reading as JSON `null` (behaviour preserved from `decodeJsonText`) | memory-files.core.test.ts:76 `{ key: 'etat/vide', value: null }` → `['etat/vide', 'null']` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Does the diff write or keep state? | `git diff a10eba17...HEAD -- '*.service.ts' '*.repository.ts' '*.controller.ts' \| grep -E 'insert\(\|update\(\|delete\(\|onConflict\|transaction\('` prints nothing; `grep -nE '^(let\|const) [a-zA-Z]+ = new (Map\|Set)\|^let '` on the changed files prints nothing (the `new Map` in `renderReadableStates` is function-local) | PASS |

## Blocking findings

- none

## Non-blocking findings

- B07 — `StoredState` (memory-files.core.ts:58-61) is written by hand beside `memoryStateTable` instead of `Pick<typeof memoryStateTable.$inferSelect, 'key' | 'value'>`, and its `value: string | null` admits a null the `notNull` column never holds.

## Notes

- No back-e2e test plants a raw non-JSON `memory_state` row and asserts `GET /api/day-plan` answers 200 `{ plan: null }`. The existing "unreadable" controller tests (day-plan.controller.test.ts:76, week-load.controller.test.ts:89, topics.controller.test.ts:64) write valid JSON of the wrong shape through `state.set`, which takes `z.json()`. The composition is covered by D01 plus D02 and the service is a one-line pass-through. Should a regression test write the row straight through the database, since that is how visual row 73 reproduced the 500?
- `renderStoredState` (memory-files.core.ts:63-69) repeats `JSON.parse(text ?? 'null')` from `decodeJsonText` (memory-changes.core.ts:158-161) instead of calling it inside the `try`. Is the duplicate intended to keep the core file free of an import from `memory-changes.core.ts`?
- The core test uses keys `etat/aujourdhui`, `etat/semaine`, `etat/vide`, while `memory_state.key` holds `aujourdhui`, `semaine` (memory-files.core.ts:27-29). The keys are opaque to the function, so the test is correct. Would the real keys read less like file paths?
- The fix applies to every state read through `readMemoryFiles`, not only the three this lot adds. A corrupt `relations`, `last_scan`, `recurring` or `freshness` row now reads as missing on its PWA route instead of a 500. Every caller (`grep` finds day-plan, week-load, topics, freshness, relations, recurring-tasks, history services) already treats `null` as missing, so this matches X1. Is silently hiding a corrupt row, with no log line, the wanted trade against surfacing it?

## Verdict: PASS
