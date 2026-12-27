# Technical validation — A proposal that looks like an existing task says so first

- Spec: [`../spec/spec.md`](../spec/spec.md) (S below) and [`../../vote-start/spec/spec.md`](../../vote-start/spec/spec.md) (V below)
- Plan: none (Tier 1)
- Branch: claude/pensive-ptolemy-ardt4u
- Base: 928fb64d221a204dc35cbc1bb4ba2a67829dc42d
- Run at: 2026-12-26T23:55:00Z
- Round: 1
- Reviewed: db5a222860d6dc933f17f387855ce7a2c7fcfd90
- Touched workspaces: @borso-app/mois-des-darons

1 use case routed to /visual-validation; out of scope for this report (S *Screens*: nothing scrolls at 375 px wide). Both specs are in the short form, so the rows come from *Behaviours*, *Limits* and *Data*. The rows on V cover what this branch changes: behaviours 2, 3, 8 and 9, and the new consequences. The others stand in the reports under `docs/features/mois-des-darons/vote-start/validation/`. Paths are relative to `apps/mois-des-darons/` unless they start at the repository root.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | S1 | `Proposer` on a similar title sends nothing and shows the question, the tasks and two buttons | site/src/components/organisms/ProposeTaskForm.tsx:56 | `if (similarTasks.length > 0) setDoubt({ proposal, similarTasks });` `else proposeTask.mutate(proposal);` | PASS |
| A02 | S1, S5 | The question shows a failure only for the insisted proposal | site/src/components/organisms/ProposeTaskForm.tsx:68 | `failure={proposeTask.error}` still holds the error of an earlier send. Failing case, reproduced in jsdom: `POST /api/tasks` answers 500 for « Appeler la mutuelle », the member retypes the title as « Tri des papiers » and taps `Proposer`. Nothing is sent, yet the question opens with the alert `Ça n'a pas marché. Réessaie.` above `Ne pas proposer` | FAIL (blocking) |
| A03 | S2 | At most 3, the closest first, whatever their status | site/src/lib/similar-tasks.core.ts:65-66 | `.toSorted((left, right) => right.ratio - left.ratio)` `.slice(0, SIMILAR_TASKS_SHOWN_MAX)`. No status is read | PASS |
| A04 | S2 | Each row is the one of the task list | site/src/components/organisms/SimilarTasksQuestion.tsx:39 | `<TaskRow key={task.id} task={task} isDone={doneTaskIds.has(task.id)} now={now}` | PASS |
| A05 | S3 | A tap closes the proposal and opens that task | site/src/routes/TasksPage.tsx:140-141 | `stopProposing();` `openTask(taskId);` | PASS |
| A06 | S4 | `Ne pas proposer` closes the sheet and sends nothing | site/src/routes/TasksPage.tsx:143 | `onGiveUp={stopProposing}` | PASS |
| A07 | S5 | `Proposer quand même` sends the proposal as typed, and a failure shows in the open sheet | site/src/components/organisms/ProposeTaskForm.tsx:73 | `proposeTask.mutate(doubt.proposal);`, with `<FailureNote failure={failure} />` at SimilarTasksQuestion.tsx:50 | PASS |
| A08 | S6 | A title that looks like no task is sent at once | site/src/components/organisms/ProposeTaskForm.tsx:57 | `else proposeTask.mutate(proposal);` | PASS |
| A09 | S7 | Alike when more than half of the words are shared, or every word of the new one is in the old one | site/src/lib/similar-tasks.core.ts:64 | `.filter(({ ratio, isContained }) => isContained \|\| ratio > SHARED_WORDS_RATIO_MIN)` | PASS |
| A10 | S7 | Titles that share no word are not alike | site/src/lib/similar-tasks.core.ts:37-42 | `return short.length >= ABBREVIATION_LETTERS_MIN && long.startsWith(short);` compares roots by prefix, which the spec does not name. Failing case, run: « Nettoyer le comptoir » finds « Faire les comptes », because the root `compt` starts `comptoir`. The spec counts no shared word there | FAIL (blocking) |
| A11 | S7 | Case, accents, endings, small words and empty verbs do not count | site/src/lib/similar-tasks.core.ts:32 | `.filter((word) => !IGNORED_WORDS.has(removeAccents(word)))`, then `removeAccents(stemmer(word))` | PASS |
| A12 | S8 | `propose_task` tells the assistant to read the tasks and ask first | api/src/tasks/tasks-tools.controller.ts:33 | ``Read `list_tasks` first: if one means the same, ask the member before proposing.`` | PASS |
| A13 | S Limits | The check refuses nothing, and the API accepts two tasks alike | api/src/tasks/tasks.service.ts | `proposeTask` is unchanged and calls `insertTask` without reading titles | PASS |
| A14 | V2 | First points in 2026 close at the Paris midnight of 1 January, later ones 24 hours after | domain/task-status.core.ts:17-18 | `if (firstPointsAt.getTime() < COMPETITION_STARTS_AT.getTime()) return COMPETITION_STARTS_AT;` `return new Date(firstPointsAt.getTime() + VOTE_DURATION_MILLISECONDS);` | PASS |
| A15 | V3 | The closing time never moves | domain/task-status.core.ts:32 | `const closesAt = selectClosingTime(firstPointsAt);`, a function of the stored first instant alone | PASS |
| A16 | V8 | Days from 48 hours up, such as `5 j`, then hours and minutes | site/src/lib/countdown.core.ts:22-23 | `if (hours < HOURS_COUNTED_IN_DAYS_FROM) return { unit: 'hours', amount: hours };` `return { unit: 'days', … }`, with `"days": "{{amount}} j"` in common.json | PASS |
| A17 | V9 | The description of `propose_task` states the new rule | api/src/tasks/tasks-tools.controller.ts:33 | `the vote closes 24 hours after the first points, or on 1 January 2027 when they came before it` | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware <the 16 changed .ts/.tsx files>` | exit 0, nothing printed. `run typecheck` also exits 0 | PASS |
| B02 | Only `as const` and `as unknown`, no `any` | `grep -nwE 'any\|as'` over the same files | only `as const`; `any` only in a test title | PASS |
| B03 | Standards checklist: "a definition in a `VOCABULARY.md` … still true" | read in full | `A task whose title has the words of the one being proposed.` at VOCABULARY.md:123. More than half of them is enough: « Nettoyer le frigo et nettoyer le four » finds « Nettoyer derrière le frigo », which has no « four ». Introduced: this branch; Fix size: one line | FAIL (non-blocking) |
| B04 | Standards checklist: "a rule in an `INVARIANTS.md` … still true" | read in full | site/src/lib/INVARIANTS.md:4 says ``A `Held by` file name sits in this folder.``, and the new line 24 names `site/src/routes/TasksPage.test.tsx`. The header of `domain/INVARIANTS.md` has the missing half, `and a path is relative to`. Introduced: this branch; Fix size: one line | FAIL (non-blocking) |
| B05 | Standards checklist, other bullets | the 6 changed source files read in full, with the blueprints `organism-form`, `organism-presentational` and `core-decision` | no other finding | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/mois-des-darons | `pnpm --filter @borso-app/mois-des-darons run test:core --changed 928fb64d221a204dc35cbc1bb4ba2a67829dc42d --coverage --reporter=verbose` | 0. 34 files, 350 tests, coverage 100 %. Includes `similar-tasks.core.test.ts`, `TasksPage.test.tsx`, `task-status.core.test.ts` and `countdown.core.test.ts` | PASS |
| C02 | @borso-app/mois-des-darons | `pnpm --filter @borso-app/mois-des-darons run test:e2e --changed 928fb64d221a204dc35cbc1bb4ba2a67829dc42d --reporter=verbose` | 0. 23 files, 210 tests. Includes `votes.controller.test.ts` and `competition-month.test.ts` | PASS |
| C03 | @borso-app/mois-des-darons | `pnpm --filter @borso-app/mois-des-darons exec vitest run --project core`, because the lockfile changed | 0. 228 files, 1856 tests | PASS |
| C04 | @borso-app/mois-des-darons | every `*.utils.ts` has a sibling `*.utils.test.ts` | none missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | S1: sends nothing | `shows the task a proposal looks like, and sends nothing when the member gives up`, site/src/routes/TasksPage.test.tsx:287; `expect(readSentBody('POST')).toBeUndefined()` :295 | PASS |
| D02 | S1: shows the sentence, the tasks and both buttons | same test, `toBe('Elle existe peut-être déjà')` :290, the row :291, `Ne pas proposer` clicked :293; `Proposer quand même` clicked in the test at :307 | PASS |
| D03 | S2: at most 3 | `shows three tasks at most`, site/src/lib/similar-tasks.core.test.ts:58; `toHaveLength(3)` :62 | PASS |
| D04 | S2: the closest first | `shows the closest task first`, site/src/lib/similar-tasks.core.test.ts:51; `toEqual([…])` :52 | PASS |
| D05 | S2: whatever their status | **structural:** `selectSimilarTasks<Task extends { readonly title: string }>`, site/src/lib/similar-tasks.core.ts:46, can read no status | PASS |
| D06 | S2: a row tells the points, the time left or the reason | `/Trier ses papiers.*25/u`, TasksPage.test.tsx:291. The same `TaskRow` with a time and a reason: `shows the points, the time left and why a task was discarded` :137 | PASS |
| D07 | S3: a tap closes the proposal and opens the task | `opens the task a proposal looks like`, TasksPage.test.tsx:298; `getByRole('dialog', { name: 'Trier ses papiers' })` :302, `toHaveLength(1)` :303 | PASS |
| D08 | S4: `Ne pas proposer` closes and sends nothing | TasksPage.test.tsx:287; `queryByRole('dialog')).toBeNull()` :294, `toBeUndefined()` :295 | PASS |
| D09 | S5: sent as typed, detail and limit included | `sends the proposal as typed when the member insists`, TasksPage.test.tsx:307; `'{"title":"Tri des papiers","detail":"Au garage","limit":"once"}'` :315 | PASS |
| D10 | S5: a failure shows and the sheet stays open | `says in the sheet that the insisted proposal did not go through`, TasksPage.test.tsx:321; `sheet.findByRole('alert')` :325 | PASS |
| D11 | S6: no similar task, sent at once | `proposes a task, then shows it among the open votes`, TasksPage.test.tsx:270; `readSentBody('POST')` :282 | PASS |
| D12 | S7: more than half of the words | `finds for « %s » the task « %s »`, similar-tasks.core.test.ts:24, case « Nettoyer le frigo et nettoyer le four »; `toEqual([existing])` :35. Exactly half is refused by « Nettoyer les vitres » :48 | PASS |
| D13 | S7: every word of the new one in the old one | same test, case « Aller chez le médecin », which shares half of the words or less of the old title | PASS |
| D14 | S7: case, accents and endings | same test, cases « DONNER MON SANG ! », « Degivrer le congelateur » and « Don du sang » | PASS |
| D15 | S7: small words and empty verbs | `does not find a task for « %s »`, similar-tasks.core.test.ts:38, cases « Aller chez le coiffeur », « Faire du sport », « Aller chez soi »; `toEqual([])` :48 | PASS |
| D16 | S8, V9: the description of `propose_task` | **structural:** a static string, api/src/tasks/tasks-tools.controller.ts:33 | PASS |
| D17 | V2: first points in 2026, the last evening included | `keeps a vote started in 2026, at %s, open until the Paris midnight of 1 January`, domain/task-status.core.test.ts:30, `closesAt: midnight` :37; `takes votes until 1 January on a task that got its first points in 2026`, api/src/tasks/votes.controller.test.ts:139 | PASS |
| D18 | V2: first points later close after 24 hours | `gives 24 hours to a vote started at the Paris midnight of 1 January`, domain/task-status.core.test.ts:46, `new Date('2027-01-02T00:00:00+01:00')` :50 | PASS |
| D19 | V2: whenever the task was proposed | `keeps a task without points open for days, then closes it 24 hours after the first ones`, votes.controller.test.ts:127; `/^2027-01-12T09:00/u` :133 | PASS |
| D20 | V2: adopted at the mean | votes.controller.test.ts:139, whose last assertion is `toEqual({ kind: 'adopted', points: 30 })` for 20 and 40 | PASS |
| D21 | V3: a changed or later vote leaves the closing time | `keeps the closing time of the first points when the vote changes, turns into a refusal or gets company`, votes.controller.test.ts:155; `expect(changed.status).toEqual(status)` | PASS |
| D22 | V8: days from 48 hours up, then hours and minutes | site/src/lib/countdown.core.test.ts:8, `['2027-01-16T12:00:00.000Z', { unit: 'days', amount: 2 }]` and one millisecond later `{ unit: 'hours', amount: 47 }`; key at :31 | PASS |
| D23 | V Consequences: no task under `À faire` before January | `are all at the vote before the month, but the one refused twice`, api/src/__test/test-seed.core.test.ts; `toHaveLength(16)` :59 | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | `castVote` (api/src/tasks/votes.service.ts), not edited, whose closing rule changes | Check-then-write | `lockTask` takes the row with `.for('update')` before `assertVoteIsOpen`, and `saveFirstPointsAt` updates that row in the same transaction, so two votes conflict on it. Concurrent tests: `lets no vote reopen a task the second refusal has just discarded` (votes.controller.test.ts:224) and `starts the 24 hours at the points that came first` (:241) | PASS |
| E02 | `proposeTask` → `insertTask` (api/src/tasks/tasks.service.ts), not edited | Check-then-write | No rule to hold. S *Limits*: "the API accepts two tasks alike" | PASS |
| E03 | Per-process state | `grep -nE '^(let\|const) [a-zA-Z]+ = new (Map\|Set)\|^let '` over `api/src/tasks/*.ts` | no match. `IGNORED_WORDS` (site/src/lib/similar-tasks.core.ts:18) is a constant of the site | PASS |

## Blocking findings

- A02 — the question opens with the failure of an earlier proposal, although nothing was sent.
- A10 — the prefix comparison finds « Faire les comptes » for « Nettoyer le comptoir », two titles that share no word.

## Non-blocking findings

- B03 — the vocabulary says a similar task has the words of the proposal, when more than half is enough.
- B04 — the header of `site/src/lib/INVARIANTS.md` does not say what a path is relative to.

## Notes

> *One bullet per UNVERIFIABLE row, plus any concern that has no failing case yet, phrased as a question.*

- The spec is incomplete: it does not name the comparison of abbreviations. « Aller chez l'ophta » finds « Aller chez l'ophtalmo » on purpose, and tests pin it. Should behaviour 7 state it, with its limit?
- A title made only of ignored words is compared with nothing. « Se voir » does not find an existing « Se voir » (run). Should an identical title always be found?
- `Ne pas proposer` stays active while `Proposer quand même` is being sent. Should it be, given that the proposal has already left?
- `docs/features/mois-des-darons/competition/spec/spec.md:64` still reads "24 hours after the first points the task moves to `À faire`". Should it carry the rule of 1 January, as it carried the previous change?

## Verdict: FAIL
