# Technical validation — Friction inventory of PR #612

- Spec: [`../inventory.md`](../inventory.md)
- Plan: none, a kaizen sweep has none by design
- Branch: claude/lessons-from-pr-612
- Base: c3221a7423949fc34bae6fcb21047dfeae81b468
- Run at: 2026-12-27T05:48:02Z
- Round: 2
- Reviewed: 9d74f316f6c3dc89052b7e4fa9458a73acdb15b4
- Touched workspaces: docs

This round reads `git diff 66da8c73bebd6c386cabb9881d79a9b6ccf985d2..HEAD`, which is the *Success* section of one spec, the round-1 report and a hook count. The other rows stand in [`technical-validation-2026-12-27-0539.md`](technical-validation-2026-12-27-0539.md). No commit message dismisses a round-1 finding. 0 use cases routed to /visual-validation; out of scope for this report.

## A. Correctness vs spec

`spec.md` below is `docs/features/archipel/one-bot-move-at-a-time/spec/spec.md`.

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Row 04, spec *Success* | The two baseline figures come from one game per release | spec.md:61 | `in that log group, one game per release`. Logs Insights, seven days to 05:22: `001fb2786` has 59 bot wakes, 55 with several records, one `game.map_seed`. `6f46ed536` has 66, 9 with several, one `game.map_seed` | PASS |
| A02 | Spec *Success* | The lock reads the offer and the victims, and its tests hold them | spec.md:55-56; bot-pace.core.ts:125-139 | `readAnsweredOffer(last) === readAnsweredOffer(entry)` and `findForcedSteal(state) !== null`. Tests at bot-pace.core.test.ts:151 and :158 for another offer, :226 for two victims, all expecting `false` | PASS |
| A03 | Spec *Success* | Sorting by moment gives the move before | spec.md:43-46 | `Sort the records of one game by moment`. The moment is the start of the request, and the lock follows the order of the revisions. The two differ when requests overlap. Failing case, run on the API with a local Postgres: a player's `buy-development-card` starts at 01.480, its first commit is aborted once by a simulated conflict, and a bot's `answer-trade` that was due at 01.500 commits first. The log holds revision 2 `01.500Z bot answer-trade`, then revision 3 `01.480Z seat buy-development-card`. The lock allowed the bot's move, which had rested 1.5 s. The rule sorts the player first and counts a miss at 20 ms. Seen in 12 runs of 12 with the simulated conflict. With no conflict, only starts in the same millisecond inverted, 3 runs of 6. Non-blocking because the game is right, the pair is recognisable in the log, and no player and bot requests were inverted among the 267 production requests that wrote a record in the seven days read (order of `game.revision` against `@timestamp` less `duration_ms`). Ordering the events by `game.revision` removes the case. Introduced: this branch. Fix size: one line | FAIL (non-blocking) |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A08, the reading rule counts moves that behaviours 4 and 5 allow | `9d74f316f` spec.md:43-53. Two discards on one seven are exempt through `an answer of the same kind as the bot record before it`, whose list takes `each kind of PendingDecision`. The live rush is handled by `When game.mode is rush, leave out the records of a seat too`. The rule was coded as written and run on 64 simulated games, classic and rush, with each set of expansions, with and without a player: 24,220 bot records, 4,032 of them under 1.5 s after the record before, 0 counted as a miss | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist | Files changed since the reviewed SHA | No source file, `VOCABULARY.md` or `INVARIANTS.md` changed since round 1 | PASS |

## C. Tests pass

`scripts/pre-push-passed.sh 66da8c73bebd6c386cabb9881d79a9b6ccf985d2` printed `knip commitlint`, and no test gate.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/archipel | `pnpm --filter @borso-app/archipel run test:core --changed 66da8c73bebd6c386cabb9881d79a9b6ccf985d2 --coverage --reporter=verbose` selects no test, because no code changed. The tests A02 cites were run by name instead: `pnpm --filter @borso-app/archipel run test:core api/src/play/bot-pace.core.test.ts --reporter=verbose`, 12 tests passed | 0 | PASS |
| C02 | @borso-app/archipel | e2e not run: no `api/` or `domain/` file changed since round 1, where it passed | n/a | PASS |

## D. Test coverage of spec

No behaviour changed since round 1. The fix is a rule for reading the log, which no code runs, so it asks for no test. Rows D01 to D04 of round 1 stand.

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None added or changed | Does the diff write to a database or keep state? | `git diff 66da8c73bebd6c386cabb9881d79a9b6ccf985d2..HEAD --name-status` lists two Markdown files and one `.tsv` | PASS |

## Blocking findings

- None.

## Non-blocking findings

- A03 — The rule sorts by moment, so a player's request that overlaps a bot's wake can be read as a miss that the lock rightly allowed. Ordering by `game.revision` avoids it.

## Notes

- The simulation behind R01 writes one record at a time, so it cannot show the overlap of A03. The probes were deleted and the test file restored.

## Verdict: PASS
