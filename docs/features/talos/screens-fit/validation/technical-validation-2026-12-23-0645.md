# Technical validation — Every Talos screen fits, with no unnecessary text

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none
- Branch: claude/serene-ptolemy-trx06m
- Base: 73bda887f4afa0659e2c720ff385fc377e45c7cd
- Run at: 2026-12-23T06:45:07Z
- Round: 2
- Reviewed: f1aca44ed335e5193efd3a3ff0e5fccc3a65f0bb
- Touched workspaces: @borso-app/talos

This report reads only `git diff 73bda887f4afa0659e2c720ff385fc377e45c7cd..HEAD -- apps/talos`, which is commit f1aca44ed, and the findings of [`technical-validation-2026-12-23-0535.md`](technical-validation-2026-12-23-0535.md). No commit message dismisses a round-1 finding.

The same commit adds behaviours 20 and 21 to the spec. Behaviour 20 is new scope, so it is walked in full. Behaviour 21 describes code round 1 already read, so it only gets its coverage rows.

2 use cases routed to /visual-validation; out of scope for this report. They are the drawing of the names on the screens of behaviour 20 and the look of the wrapped graph labels of behaviour 21. The spec lists no routing itself, so this split is the validator's.

Paths starting with `api/` are under `apps/talos/`. `organisms/` is under `apps/talos/site/src/components/`, and `lib/` and `App.titles.test.tsx` are under `apps/talos/site/src/`. "Probe" means a temporary test or edit, run and then removed.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | B20 | The API sends the titles as `pageTitles` beside every text | api/src/memory/page-titles.service.ts, `attachPageTitles` | `const pathsByItem = items.map((item) => [...listPathsInTexts(item), ...listOtherPaths(item)]);`. The todos, proposals, drafts, commitments, search, pages, history, topics, focus, candidates, day plan, week, recurring tasks, birthdays and freshness services all call it | PASS |
| A02 | B20 | "read in one query per answer" | api/src/memory/page-titles.service.ts:13-16 | `listPageHeads(paths)`, then `listPageHeads(pathsLeft)`. Case: `GET /api/pages/second-brain/projets/lien`, whose text links a meeting titled `Point avec [[…/berenice-castelnau]]`, reads titles in two queries where the spec says one. The count stays at two however many links there are, so the fix is one word in the spec | FAIL (non-blocking) |
| A03 | B20 | When the read fails, the answer still comes, and the event carries `memory.is_titles_read_failed` | api/src/memory/page-titles.service.ts:28 | `addWideEventFields({ 'memory.is_titles_read_failed': true }); return new Map();` | PASS |
| A04 | B20 | Without titles, the names are rebuilt from the paths | lib/plain-text.core.ts:25-28 | `return title === undefined ? rebuildName(path) : …` | PASS |
| A05 | B20 | Every text passes through the same function | lib/plain-text.core.ts:18 | `nameLinkedPages`, `readTitleText` and both HTML renderers all call `buildPageNamer(pageTitles)` | PASS |
| A06 | B20 | The message of a draft and the « Brouillon » tab show the names | lib/queries/named-texts.core.ts:81 and :97 | `body: nameLinkedPages(draft.body, draft.pageTitles)` and `draft: nameLinkedPages(draft, pageTitles)` | PASS |
| A07 | B20 | « Copier » copies what is shown | organisms/DraftView.tsx | `onClick={() => actions.copy(draft.body)}`, the same named `draft.body` the paragraph draws | PASS |
| A08 | B20 | An edited field keeps the stored text | organisms/TodoDetail.tsx:85, organisms/ListedTodoRow.tsx:70 | `text={todo.storedText}` | PASS |
| A09 | B20 | A choice and a focus are sent back as stored | organisms/ProposalDecisionForm.tsx:59, organisms/FocusChoice.tsx:45 | `decide({ decision: 'acceptee', option })` under a label of `nameLinkedPages(option, pageTitles)`, and `const focus = useStoredFocus();` | PASS |
| A10 | Goal | "It changes no stored data" | api/src/memory/memory-record-operations.service.ts:107 | ``key: `${TODO_LIST_CLAIM_KEY_PREFIX}${todo.list}` ``. Case: `POST /api/todos` with `Appeler Acme` now also writes the row `todos.claimed_at.personal` in `memory_state`. `MEMORY-CONTRACT.md` says so and nothing reads it, so the fix is a line in the spec | FAIL (non-blocking) |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | E01, blocking | `f1aca44ed` api/src/proposals/proposals.service.ts:122-131. `launchProposalRun` now runs before `return await attachPageTitlesToOne(proposal)`, and a failed title read no longer throws. `fires the run of an accepted proposal before it reads any title` at api/src/memory/page-titles.service.test.ts:389 makes the read fail, then asserts `expect(answer.status).toBe(200)` and `expect(fetcher).toHaveBeenCalledBefore(vi.mocked(listPageHeads))` | PASS |

The five non-blocking findings were not dismissed, so they get no row of their own. Their state shows elsewhere in this report. A01 is answered by behaviour 20. B03 is fixed (D04). D19 is fixed in part (D11). E03 and E04 are fixed (E02 to E04).

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware <the 60 changed .ts and .tsx files>` | exit 0, nothing printed | PASS |
| B02 | Assertions limited to `as const` and `as unknown`, no `any` | `grep -nP` over the same files | Every hit is prose in a test name or a comment. `pnpm --filter @borso-app/talos run typecheck` also prints no error | PASS |
| B03 | Standards checklist: "checks that a definition in a `VOCABULARY.md` and a rule in an `INVARIANTS.md` are still true" | read in full | `Two todos of one list with the same day added never take the same text` at api/src/todos/INVARIANTS.md:16. Case: `Appeler Acme` added from the app, then `todo.add` with the same text, list and day through `/api/agent/changes`, without `isUniqueInList`. Probe: the list holds the todo twice. `MEMORY-CONTRACT.md` makes the flag optional on purpose, so the rule should say it holds for the app's own writes. Introduced: this branch. Fix size: one line | FAIL (non-blocking) |
| B04 | Wide event tells the whole story (CLAUDE.md, *Logging invariant*) | read in full | `} catch {` at api/src/memory/page-titles.service.ts, `readTitlesUnlessTheReadFails`. Case: `listPageHeads` rejects with `syntax error at or near FROM`. Probe: the event of `GET /api/todos` says `"memory.is_titles_read_failed":true` and `"outcome":"success"`, and no field carries the error. Nothing calls `reportUnhandledError` either, as `launchProposalRun` does. Before this commit the same error answered 500 and was reported. Introduced: this branch. Fix size: one line | FAIL (non-blocking) |
| B05 | Standards checklist, every other `reviewer` bullet | the changed source files, `VOCABULARY.md` and the three `INVARIANTS.md` read against the bullets | No other finding | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/talos | `pnpm --filter @borso-app/talos exec vitest run --project core --changed 73bda887f4afa0659e2c720ff385fc377e45c7cd --coverage --reporter=verbose --maxWorkers=2` | 0. 29 files, 318 tests, coverage 100% | PASS |
| C02 | @borso-app/talos | `pnpm --filter @borso-app/talos run test:e2e --changed 73bda887f4afa0659e2c720ff385fc377e45c7cd --reporter=verbose` (the project fixes one worker) | 0. 27 files, 264 tests | PASS |
| C03 | @borso-app/talos | `scripts/mutate-changed.sh 73bda887f4afa0659e2c720ff385fc377e45c7cd apps/talos` | 0. 437 killed, 2 timed out, 0 survived | PASS |
| C04 | @borso-app/talos | every `*.utils.ts` has a sibling `*.utils.test.ts` | None is missing | PASS |

`git rev-list --merges 73bda887f4afa0659e2c720ff385fc377e45c7cd..HEAD` prints nothing.

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | B20: titles sent beside proposals, drafts and todos | `name the pages linked from a title, a subject, a draft or the text of a todo` at api/src/memory/page-titles.service.test.ts:217: `toMatchObject({ items: [{ text: LINK, ...NAMED_PERSON }] })` | PASS |
| D02 | B20: titles sent with the topics, the candidates, the recurring tasks and the focus | `come with the state %s serves` at api/src/memory/page-titles.service.test.ts:290 and `come with the focus, and with the one just saved` at :295: `toMatchObject(NAMED_PERSON)` | PASS |
| D03 | B20: the cost does not grow with the links | `cost one query, whether a page has one link or two hundred` in api/src/memory/page-titles.service.test.ts: `expect(many['database.calls']).toBe(single['database.calls'])` | PASS |
| D04 | B20: the titles read inside a title are counted | `count as found each title read, those named inside a title included` at api/src/memory/page-titles.service.test.ts:301: `'memory.titles_asked': 3, 'memory.titles_found': 3` | PASS |
| D05 | B20: a failed read leaves the answer standing, and the event says so | `leaves %s %s answered without titles, and the event says so` at api/src/memory/page-titles.service.test.ts:370, on eight reads and three writes: `'http.response.status_code': 200, 'memory.is_titles_read_failed': true` | PASS |
| D06 | B20: the names are then rebuilt from the paths | `is rebuilt from its path when the page does not exist` in lib/plain-text.core.test.ts: `expect(buildPageNamer(undefined)('a/alice-martin')).toBe('Alice Martin')` | PASS |
| D07 | B20: the draft message, the « Brouillon » tab and « Copier » | `names the page by its title in %s` at App.titles.test.tsx:339, rows « a draft » and « the draft of a proposal », then `copies the message of a draft as it is shown` at :385: `expect(writeText).toHaveBeenCalledWith(named('Bonjour'))` | PASS |
| D08 | B20: an edited todo keeps its link | `keeps the link in the field that edits a todo opened from %s` at App.titles.test.tsx:394: `expect(field?.value).toBe(link('Rappeler'))` | PASS |
| D09 | B20: a choice is sent as stored | `names the page an option links to, and sends the option as it is stored` at organisms/ProposalDecisionForm.test.tsx:104: `toEqual([{ decision: 'acceptee', option: 'Écrire à [[p/berenice]]' }])` | PASS |
| D10 | B20: a focus is sent as stored | `saves a focus with the title it is stored under` at App.titles.test.tsx:404: `items: [{ title: link('Boucler'), why: link('Compte pour') }]` | PASS |
| D11 | B20: the title shows on every screen | `names the page by its title in %s` covers 25 screens. Probe: `pageTitles` replaced by `undefined`, one file at a time. PendingProposal, PendingProposalList, LearningEntries, HistoryEntry and BrainSearch turn it red. Three do not, and all 113 site test files still pass: organisms/LearningSheet.tsx (the row « a learning » finds the name in the list behind the sheet), organisms/OpenCommitmentRow.tsx:34 and organisms/TodoTopics.tsx:82 (no test reads the counterpart of an awaited commitment). Case: the reason `Sans réponse de [[…/berenice]]` would read « Berenice » in the sheet instead of « Bérénice de Castelnau », with nothing red | FAIL (non-blocking) |
| D12 | B21: a commitment shows its title in place of its path | `says its title once, beside the arrow, in place of its path` at organisms/CommitmentDetail.test.tsx:102: `expect(screen.queryByText(COMMITMENT_PATH)).toBeNull()` | PASS |
| D13 | B21: from the fourth recipient, two names and « +n » | `shows up to three, and past that the first two with the count of the others` at organisms/draft-board.core.test.ts:117: `toEqual({ shown: ['a', 'b'], hiddenCount: 2 })` | PASS |
| D14 | B21: the « +n » chip opens a sheet with all of them | `keeps the message in view under six recipients, all of them one tap away` at organisms/DraftView.test.tsx:129: the six names read in `dialog li` | PASS |
| D15 | B21: the graph labels wrap | `wraps a long name and a long role between words, without losing one` at organisms/around-label.core.test.ts:32, and `splits a word wider than the room, one letter at least on each line` at :49: `toEqual(['Anticonsti', 'tution'])` | PASS |
| D16 | B21: the summary day is said once | `says the day of the summary once, on the chip that carries it` at organisms/BrainPageView.test.tsx:126: `expect(screen.queryByText(/Résumé/)).toBeNull()` | PASS |
| D17 | B21: the excerpt leaves out the title | `leaves the title out of the start, whole or cut, before a heading or a sentence` at organisms/brain-search.core.test.ts:32: `toBe('En bref · Responsable des achats…')` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | `decideProposal` and `cancelProposalDecision` → `didChangeProposalFromStatus` (api/src/memory/memory-record-operations.service.ts:202) | Check-then-write | Unchanged: one conditional update on `expectedStatus`. Its two concurrent tests in proposals.controller.test.ts pass in C02 | PASS |
| E02 | `changeDraftStatus` → `changeDraftStatusOperation` (api/src/memory/memory-draft-operations.service.ts:65) | Check-then-write | `findDraftForUpdate` locks the row by its primary key, then `operation.expectedStatus !== before.status` refuses, and the same row is written. Concurrent test `lets one of two status changes sent together win, and refuses the other` at api/src/drafts/drafts.controller.test.ts:65: `toStrictEqual([200, 409])` and one event. Probe: it turns red without `expectedStatus` | PASS |
| E03 | `addTodo` and `changeTodo` → `refuseTakenTask` (api/src/memory/memory-record-operations.service.ts:103) | Check-then-write | Each write first claims one row, `upsertState(… todos.claimed_at.<list>)`, by the primary key of `memory_state`. The second request waits on it, then reads the list. Concurrent tests at api/src/todos/todos.controller.test.ts:144 and :164: `toStrictEqual([201, 409])` and `toStrictEqual([200, 409])`, then a count of 1. Probe: both turn red without the claim | PASS |
| E04 | `reinstateTodo` against `addTodo` (api/src/todos/todos.service.ts, `planRestoredTodo`) | Check-then-write | Both carry `isUniqueInList: true` and take the same claim. Concurrent test `keeps one todo when it is added while the same line is restored` at api/src/todos/todos.controller.test.ts:189: `expect(await countTodosNamed('Appeler')).toBe(1)`. Probe: it turns red without the claim | PASS |
| E05 | `deleteDraft`, `deleteTodo` and `replaceFocus` | Is the write changed? | Only what is read before a draft removal (`readMemoryDraft`) and what is answered after a focus write changed. No new decision rests on an earlier read | PASS |
| E06 | Per-process state | module-level `Map`, `Set` or `let` added in api/ | None in the diff. `readTitlesUnlessTheReadFails` builds its `Map` per call | PASS |

## Blocking findings

- None.

## Non-blocking findings

- A02 — the spec says one query per answer, and an answer whose titles link other pages takes two.
- A10 — the spec says no stored data changes, and each todo write from the app now stores a claim row.
- B03 — the todo invariant says "never", and an agent write without `isUniqueInList` stores the same todo twice.
- B04 — a failed title read leaves no trace of its cause, in the event or in the error reports.
- D11 — no test holds the page title in the learning sheet and on the counterpart of an awaited commitment, in the list and by topic.

## Notes

- The spec does not name the 409 on two draft changes or two same todos sent at once. The rule lives in `CONTRAT.md`, `MEMORY-CONTRACT.md` and two `INVARIANTS.md`.
- On Aurora DSQL the claim row of a todo list does not make the second write wait. It makes it fail at commit and run again, three attempts at most (`MAXIMUM_CONFLICT_ATTEMPTS`). This is inferred from the code and was not run, because the tests use Postgres. Can more than three writes reach one list at once, now that ticking a todo takes the claim too?
- The place of the day plan (`lieu`) is drawn as stored in `DayHeader.tsx`, while the titles of its meetings are named. `CONTRAT.md` shows a plain city there. Can it ever hold a link?

## Verdict: PASS
