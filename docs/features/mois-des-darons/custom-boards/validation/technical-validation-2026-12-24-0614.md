# Technical validation — A member builds a board of charts and has it published

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: [`../plan/plan.md`](../plan/plan.md)
- Branch: claude/cool-mccarthy-ifi2a8
- Base: d011c159dc7596bdd6089b76f130405c1621071c
- Run at: 2026-12-24T06:19:52Z
- Round: 2
- Reviewed: a005006b52752af0ef347f06d7dffa746a3c9b0e
- Touched workspaces: @borso-app/mois-des-darons

The brief gave neither `base_ref` nor `round`. The round is 2 because `technical-validation-2026-12-24-0520.md` exists, and this report reads only `a8b8defe01100ddc10ca73dc6037d71eccc68902..a005006b52752af0ef347f06d7dffa746a3c9b0e`, from the `Reviewed:` line of that report. The base above is the one round 1 recorded.

No use case of this diff is routed to `/visual-validation`. The three that round 1 routed stay routed. The fix commits dismiss no finding, so every round-1 finding is re-checked as fixed or not.

## A. Correctness vs spec

Only the spec row this round added, and the code it asks for.

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Questions, "Slider whose dimension, or the values kept of it, change while it has moved or plays" (spec.md:153) | "Back to its last position, still, as when it opens", in the settings | apps/mois-des-darons/site/src/components/organisms/ComponentEditor.tsx:70 | `<ComponentPreview key={composeCourseKey(component)} component={component} data={data} />`. The key holds the dimension and the values kept of it (`return [dimension, ...kept].join(' ');` in board-slider.core.ts), so a change of either mounts a new slider, and the old one clears its timer through `pauseOnceGone` | PASS |
| A02 | Same row | The same on an opened board | apps/mois-des-darons/site/src/components/organisms/BoardView.tsx:65 | `key={composeCourseKey(component)}` on `BoardTile` | PASS |
| A03 | Same row | Spec amended after the plan; files taken from the diff | spec.md:153 | The only spec change of the diff, one row marked `(delegated, 2026-12-24)` | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | C03, the mutation gate (blocking) | `4629751b2af1569859dd0f8f6f5752e685d34afd`. The gate exits 0 at 100.00 over the 13 gated files of the diff, which include all 11 files C03 listed: 424 killed, 1 timeout, 0 survived, 0 without coverage, 1 error. Three `Stryker disable` comments were added, checked in B03 | PASS |
| R02 | B03, the colour rule | `9adab57c86c75317efc66a425ce55314bb3541bd` apps/mois-des-darons/domain/INVARIANTS.md:35 and :37. Two rules, each naming its own test. The first test asserts the allowed colours are `['member', 'task', 'limit', 'proof', 'proposer']` for X on the day of the week, so allowing `day` turns it red | PASS |
| R03 | B04, the filter rule | `9adab57c86c75317efc66a425ce55314bb3541bd` apps/mois-des-darons/domain/INVARIANTS.md:49. The rule on identifiers names `keeps any identifier of a %s`, which asserts `isFilterAllowed(dimension, 'Xk3bQ', '0b6f3c1e')` is true for a member, a task and a proposer | PASS |
| R04 | B05, the play rule | `a99b66acb3ecea40fa4afb381bba0b33ff0d9b20` apps/mois-des-darons/site/src/lib/board-data/INVARIANTS.md:85, :87 and :89. Three rules, each naming a test that asserts it. The one on leaving the page asserts `expect(vi.getTimerCount()).toBe(0);` after `unmount()` | PASS |
| R05 | B06, a slider keeps its position and its timer | `a99b66acb3ecea40fa4afb381bba0b33ff0d9b20` ComponentEditor.tsx:70. Red probe: without the key, `takes a slider back to its end, still, once it runs over something else` fails with `expected '0' to be '1'` | PASS |
| R06 | B07, two failed saves leave the first one in the list | `12c0342446c1c9b2ef65ca4af75be0df7e43b0f3` apps/mois-des-darons/site/src/lib/queries/board-cache.core.ts:62. Red probe: with `stored` always taken from the screen, `goes back to what the server holds once two saves in a row have failed` fails with `expected [ 'Premier' ] to deeply equal [ 'Stocké' ]` | PASS |
| R07 | B08, a list read in flight removes a board just created | `12c0342446c1c9b2ef65ca4af75be0df7e43b0f3` apps/mois-des-darons/site/src/lib/queries/boards.queries.ts:59. Red probe: without `cancelQueries`, `keeps the new board when a list read before it answers after it` fails with `expected [ 'Stocké' ] to deeply equal [ 'Premier', 'Stocké' ]` | PASS |
| R08 | E04, two proposals at the same instant have no test | `9adab57c86c75317efc66a425ce55314bb3541bd` apps/mois-des-darons/api/src/boards/boards.controller.test.ts:373. Red probe in E01 | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the changed `.ts` and `.tsx` files of the diff | exit 0, no output | PASS |
| B02 | No `any`, assertions limited to `as const` and `as unknown` | `grep -nP` on the same files | Matches are test titles, one comment and the string `'any'` used as an id in a test | PASS |
| B03 | Standards checklist: "`reviewer` checks that the reason on a disable comment is a claim about that line which a reader can check" (docs/standards/12-linting-and-gates.md:583) | read in full | Three `Stryker disable next-line ArrayDeclaration`, one in slider-play.hook.ts and two in draft-saving.hook.ts. The first list is empty and the callback reads only a ref. The other two rest on `mutate` keeping its identity, which the installed `useMutation` gives: it memoises `mutate` on an observer created once by `useState` (read in its source) | PASS |
| B04 | Standards checklist: rules of the three changed `INVARIANTS.md` still true, and each named test asserts its rule (docs/standards/01-naming.md:336 and :339) | the changed rules read against the tests they name | Each named test exists and asserts its rule | PASS |
| B05 | Standards checklist, the other `reviewer` bullets | the changed source files read in full | Nothing found | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/mois-des-darons | `pnpm --filter @borso-app/mois-des-darons run test:core --changed a8b8defe01100ddc10ca73dc6037d71eccc68902 --coverage --reporter=verbose` | 0. 22 files, 197 tests, 100% coverage, among them `board-wording.hook.test.tsx` and `tile-slider.hook.test.tsx` | PASS |
| C02 | @borso-app/mois-des-darons | `pnpm --filter @borso-app/mois-des-darons run test:e2e --changed a8b8defe01100ddc10ca73dc6037d71eccc68902 --reporter=verbose` | 0. 2 files, 26 tests: `boards.controller.test.ts` and `boards-match-ranking.test.ts` | PASS |
| C03 | @borso-app/mois-des-darons | `scripts/mutate-changed.sh a8b8defe01100ddc10ca73dc6037d71eccc68902 apps/mois-des-darons` | 0. `Final mutation score of 100.00`, 13 files | PASS |
| C04 | @borso-app/mois-des-darons | Each `*.utils.ts` has a sibling `*.utils.test.ts` | 0. None missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | The dimension of a slider changes in the settings: back to the last position, still | `takes a slider back to its end, still, once it runs over something else` at apps/mois-des-darons/site/src/components/organisms/BoardComposer.test.tsx:230, `expect(screen.getByRole<HTMLInputElement>('slider', { name: 'Daron' }).value).toBe('1');` and `expect(screen.queryByRole('button', { name: 'Pause' })).toBeNull();` | PASS |
| D02 | The values kept of that dimension change | `changes with what the slider runs over` at apps/mois-des-darons/site/src/lib/board-data/board-slider.core.test.ts:100, which expects the key `'day 2027-01-02 2027-01-05'`. The use of that key by the settings is held by D01 | PASS |
| D03 | The same on an opened board | None found. Removing the key at apps/mois-des-darons/site/src/components/organisms/BoardView.tsx:65 leaves the 34 core test files matching `Board` green, 366 tests. The case no test holds: a reader moves the `Jour` slider of a published board to its first day, an admin accepts a version where the same component slides over `Daron`, and the list is read again. Without the key the slider would open on the first friend, not the last (inferred from the code). The code is right today. Introduced: this branch; Fix size: one test | FAIL (non-blocking) |
| D04 | "Saving fails: the board says so and keeps what was typed", with two saves in flight | `goes back to what the server holds once two saves in a row have failed` at apps/mois-des-darons/site/src/lib/queries/boards.queries.test.tsx:99, `expect(result.current.unsaved?.content).toEqual(SECOND);` | PASS |
| D05 | "The author proposes again while a copy waits: the new copy replaces it", from two devices at once | `keeps one copy waiting when an author proposes from two devices` at apps/mois-des-darons/api/src/boards/boards.controller.test.ts:373, `expect(await listOutcomes()).toEqual(['replaced', null]);` | PASS |

## E. Scale

The diff changes no `*.service.ts`, `*.repository.ts` or `*.controller.ts`. The write paths are those of round 1, whose rows E01 to E03 and E05 to E08 stand.

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | `proposeBoard` against itself (apps/mois-des-darons/api/src/boards/boards.service.ts:135) | Concurrent proof | Held by the lock and the write of the board row. The test at boards.controller.test.ts:373 sends two proposals while a third transaction holds that row, and asserts both statuses, the copy that waits and the outcomes. Red probe: with the lock dropped and the board row written after `insertVersion`, the test fails, because the board no longer matches the expected draft and waiting copy | PASS |
| E02 | Saves, proposals and the deletion of one board, in the browser | Order of two writes in flight | `scope: nameWriteQueue(boardId)` at boards.queries.ts:84 and :137 sends them one after the other, so a later save never settles before an earlier one, which `startAttempt` and `settleAttempt` rely on | PASS |

## Blocking findings

None.

## Non-blocking findings

- D03 — no test fails when an opened board loses the key that takes a slider back to its end.

## Notes

- The fix round added one product choice to the spec, at spec.md:153, marked as delegated. The operator has not seen it: a slider goes back to its last position when its dimension or the values kept of it change.
- The mutation gate was run from the round-1 reviewed SHA, not from the base. The other gated files of the feature were not mutated again in this round.
- Each red probe was restored from a copy, and the tree holds no other change than this report.

## Verdict: PASS
