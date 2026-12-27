# Technical validation — A proposal that looks like an existing task says so first

- Spec: [`../spec/spec.md`](../spec/spec.md) (S below) and [`../../vote-start/spec/spec.md`](../../vote-start/spec/spec.md) (V below)
- Plan: none (Tier 1)
- Branch: claude/pensive-ptolemy-ardt4u
- Base: 928fb64d221a204dc35cbc1bb4ba2a67829dc42d
- Run at: 2026-12-27T00:00:05Z
- Round: 2
- Reviewed: 48b822275d376c72f7d7d62e47e549524c38fac6
- Touched workspaces: @borso-app/mois-des-darons

This round reads only `db5a222860d6dc933f17f387855ce7a2c7fcfd90..48b822275d376c72f7d7d62e47e549524c38fac6`. The other rows stand in [round 1](./technical-validation-2026-12-26-2345.md). The range also carries new scope, behaviour 10 of V, in `TaskRow.tsx` and `task-board.core.ts`, which round 1 never read. Categories A and D walk it, and walk behaviour 7 of S, whose text and code the fix changed.

1 use case routed to /visual-validation; out of scope for this report (V10: the check drawn on a voted row). Paths are relative to `apps/mois-des-darons/` unless they start at the repository root.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | V10 | The tasks an admin has not voted on come first, the voted ones follow | site/src/components/organisms/task-board.core.ts:42 | `.toSorted((left, right) => Number(hasOwnVote(left)) - Number(hasOwnVote(right)))`, a stable sort | PASS |
| A02 | V10 | A voted task shows a check and the vote, points or `Refus` | site/src/components/molecules/TaskRow.tsx:52-58 | `<Icon name="done" className="size-5" strokeWidth={3} />`, then `isPoints ? ( ownVote.points ) : ( … t('tasks.vote.refusal') …` | PASS |
| A03 | V10 | The time left of a voted task moves beside its limit | site/src/components/molecules/TaskRow.tsx:45-46 | `{row.detail}` `{hasClosing ? <> · {closing}</> : null}` | PASS |
| A04 | V10 | Another admin and a member see nothing of it | api/src/tasks/task-view.core.ts:90 | `votesOfTask.find((vote) => vote.adminId === reading.viewerId)`, the only vote an open task carries. The site reads that field alone | PASS |
| A05 | S7 (amended) | Ignored words count when the title holds nothing else | site/src/lib/similar-tasks.core.ts:33 | `const comparedWords = tellingWords.length === 0 ? words : tellingWords;` | PASS |
| A06 | S7 (amended) | A word of 6 letters or more, endings off, counts as the longer one it starts | site/src/lib/similar-tasks.core.ts:6, :38 | `const ABBREVIATION_LETTERS_MIN = 6;` `return short.length >= ABBREVIATION_LETTERS_MIN && long.startsWith(short);` Run: « Congélo » finds « Dégivrer le congélateur » | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A02, the question opened with the failure of an earlier proposal | `48b822275` site/src/components/organisms/ProposeTaskForm.tsx:60 `proposeTask.reset();`. Held by `leaves the failure of an earlier proposal out of the question`, site/src/routes/TasksPage.test.tsx:348, which fails on `expect(sheet.queryByRole('alert')).toBeNull()` when that line is removed (run) | PASS |
| R02 | A10, « Nettoyer le comptoir » found « Faire les comptes » | `48b822275` site/src/lib/similar-tasks.core.ts:6, the prefix now needs 6 letters, and S7 states the rule. Run: finds nothing. Held by the case at site/src/lib/similar-tasks.core.test.ts:46 | PASS |

No commit message after the reviewed SHA dismisses a round-1 finding. The two non-blocking ones, B03 and B04, were edited in `VOCABULARY.md` and `site/src/lib/INVARIANTS.md`, and both sentences now hold.

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware <the 8 changed .ts/.tsx files>` | exit 0, nothing printed. `run typecheck` also exits 0 | PASS |
| B02 | Only `as const` and `as unknown`, no `any` | `grep -nwE 'any\|as'` over the same files | only `as const`, and one `as` in a test title | PASS |
| B03 | Standards checklist: "a rule in an `INVARIANTS.md` … still true" | read in full, then run | `Two titles that share only a verb such as « aller » or « faire » are not alike.` at site/src/lib/INVARIANTS.md:22. Since A05, « Faire » finds « Se faire voir » and « Aller » finds « Aller chez soi » (run). The spec allows it with "unless the title holds nothing else", and the rule lacks that exception. Introduced: this branch; Fix size: one line | FAIL (non-blocking) |
| B04 | Standards checklist, other bullets | the 5 source files of the range read in full, with the blueprints `molecule-presentational`, `core-view-intent`, `organism-form` and `core-decision` | no other finding | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/mois-des-darons | `pnpm --filter @borso-app/mois-des-darons run test:core --changed db5a222860d6dc933f17f387855ce7a2c7fcfd90 --coverage --reporter=verbose` | 0. 4 files, 67 tests, coverage 100 % on `task-board.core.ts` and `similar-tasks.core.ts`. Includes `task-board.core.test.ts`, `similar-tasks.core.test.ts` and `TasksPage.test.tsx` | PASS |
| C02 | @borso-app/mois-des-darons | e2e | not run: no api/ or domain/ file changed in the range | PASS |
| C03 | @borso-app/mois-des-darons | every `*.utils.ts` has a sibling `*.utils.test.ts` | none missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | V10: tasks waiting for the vote first, voted ones after | `puts the tasks the reader voted on after the ones that wait for their vote`, site/src/components/organisms/task-board.core.test.ts:79; `toEqual(['waiting', 'also-waiting', 'refused', 'valued'])` | PASS |
| D02 | V10: each with a check | routed to /visual-validation. The test of D03 reads the text of the row, not its icon | routed to /visual-validation |
| D03 | V10: their vote, a number of points or `Refus` | `marks the tasks an admin voted on, with their vote, below the ones that wait for it`, site/src/routes/TasksPage.test.tsx:198; `stringMatching(/^PurgerUne fois · .*[56] hTon vote 30$/u)` and `stringMatching(/^BouderUne foisTon vote Refus$/u)` | PASS |
| D04 | V10: the time left beside the limit | same test, `/^PurgerUne fois · .*[56] hTon vote 30$/u` puts the time before the vote, and the row without a closing time has no ` · ` | PASS |
| D05 | V10: another admin and a member see nothing of it | `shows no amount, refusal, count or voter in any answer but the own vote, and no log says how one voted`, api/src/tasks/votes.controller.test.ts, for `[author, third]`; `expect(text).not.toMatch(/"points"\|refusal\|"votes"\|…/u)` :213. Also `says nothing of the votes to a reader who cast none, while the vote is open`, api/src/tasks/task-view.core.test.ts:48; `ownVote: null` :52 | PASS |
| D06 | S7: ignored words count when the title holds nothing else | `finds for « %s » the task « %s »`, site/src/lib/similar-tasks.core.test.ts, case `['Se voir', 'Se voir']` :31; `toEqual([existing])` | PASS |
| D07 | S7: a word of 6 letters counts as the longer one it starts | same test, case `['Congélo à dégivrer', 'Dégivrer le congélateur']` :32 | PASS |
| D08 | S7: a shorter one does not | `does not find a task for « %s »`, same file, case `'Nettoyer le comptoir'` :46, whose neighbour « Faire les comptes » has a root of 5 letters; `toEqual([])` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none in the range | Write path or per-process state | `git diff --name-only db5a222860d6dc933f17f387855ce7a2c7fcfd90..HEAD` lists no file under `api/` or `domain/`. The write paths of the branch stand in round 1, E01 to E03 | PASS |

## Blocking findings

- none

## Non-blocking findings

- B03 — the invariant on titles that share only a verb lacks the exception the spec now has, for a title made of nothing else.

## Notes

> *One bullet per UNVERIFIABLE row, plus any concern that has no failing case yet, phrased as a question.*

- The message of `48b822275` says "An identical title is always found". A title with no letter or number is not: « 🍺 » does not find « 🍺 » (run). The spec does not promise it, so is the exception worth anything beyond the wording?

## Verdict: PASS
