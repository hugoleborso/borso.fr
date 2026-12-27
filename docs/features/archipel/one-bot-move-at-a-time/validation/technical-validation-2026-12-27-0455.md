# Technical validation — Archipel plays one bot move at a time

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none
- Branch: claude/one-bot-move-at-a-time
- Base: 2ece68653a4b8d9c118807faab260bba3d956359
- Run at: 2026-12-27T04:56:45+00:00
- Round: 1
- Reviewed: b0c0c8b166d6c72c515a04459ca6371a78f1f729
- Touched workspaces: @borso-app/archipel

This is round 1 on the revision made since the last report, one commit, `b0c0c8b16`. The diff is smaller than the spec. The rows on the rest of the spec stand in [`technical-validation-2026-12-27-0440.md`](technical-validation-2026-12-27-0440.md) and [`technical-validation-2026-12-27-0450.md`](technical-validation-2026-12-27-0450.md), and are left out here. The rows below cover the claims this commit touches, among them the three open findings of the last report (its A01, D02 and B01).

0 use cases routed to /visual-validation; out of scope for this report.

Paths below are relative to `apps/archipel/api/src/play/` unless they start with `apps/` or `docs/`.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Behaviours 1 and 4 | A seat taken back between two bots that owe the same answer does not delay the second | bot-pace.core.ts:88, :155 and due-work.core.ts:195 | `return records.findLast((record) => record.action.type !== 'seat-resumed');` is read by the refusal, `const last = findLastMove(records);`, and by the schedule, `isOwingTheSameAnswer(state, findLastMove(records), deadline.seat)`. The failing case of the last report was run again through the real `selectDueWork`, `resolveDueEntry` and `applyEntry`: both seats are taken over at 30000 ms, seat 1 discards and is given back at 31500 ms, and seat 2 now discards at 31500 ms, where it waited until 33000 ms | PASS |
| A02 | Behaviour 1 | A seat taken back changes no rest | bot-pace.core.ts:111 | `const last = findLastMove(records);` in `selectBotMoment`, then `: last;` at :101 outside a live rush, so the end of a turn still gives 2.5 s | PASS |
| A03 | Behaviour 5 | In a live rush the rest runs from the last bot move or the last event of the clock | bot-pace.core.ts:100 | `? findLastMove(records.filter((record) => !isPlayedByHand(record)))` keeps the records the former condition kept, neither played by hand nor a seat taken back | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist: "checks that a definition in a `VOCABULARY.md` and a rule in an `INVARIANTS.md` are still true" | INVARIANTS.md, the rules on the rest and on the shared answer | `Bots that owe an answer to the same question answer in the same wake.` was false in the last report. The run of A01 shows both discards in one wake | PASS |
| B02 | Standards checklist: "that a `find…` returns `null` rather than a sentinel" | `findLastMove`, the one function the commit adds | It returns `ActionRecord \| undefined`, the absence `findLast` gives. `lint-rules/verb-promises-match-return-type.test.js:17` lists `undefined` as valid | PASS |
| B03 | Standards checklist: the other `reviewer` bullets on naming, purity, typing and comments | bot-pace.core.ts and due-work.core.ts, the two source files changed, read in full against blueprint `core-decision` | No finding | PASS |
| B04 | Type assertions limited to `as const` and `as unknown`, no `any` | `grep -nw any` and `grep -nE '\bas [A-Za-z]'` on the four changed `.ts` files | Matches are test titles and `as const` | PASS |
| B05 | Lint and types | `pnpm exec oxlint apps/archipel/api/src/play`, `pnpm --filter @borso-app/archipel run typecheck` | Exit 0 and exit 0 | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/archipel | `scripts/pre-push-passed.sh 2ece68653a4b8d9c118807faab260bba3d956359` | 1 | PASS (it printed no gate, so both suites were run below) |
| C02 | @borso-app/archipel | `pnpm --filter @borso-app/archipel run test:core --changed 2ece68653a4b8d9c118807faab260bba3d956359 --coverage --reporter=verbose` | 0 | PASS (5 files, 83 tests, `bot-pace.core.test.ts` and `due-work.core.test.ts` among them; coverage 100 %) |
| C03 | @borso-app/archipel | `pnpm --filter @borso-app/archipel run test:e2e --changed 2ece68653a4b8d9c118807faab260bba3d956359 --reporter=verbose` | 0 | PASS (12 files, 149 tests, `play.controller.test.ts` among them) |
| C04 | @borso-app/archipel | each `*.utils.ts` has a sibling `*.utils.test.ts` | 0 | PASS (none missing) |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 1 and 4: the schedule asks the second bot at once when a seat is taken back between the two answers | `asks a bot at once for the answer another bot just gave, and dates its next move a rest later` in due-work.core.test.ts; `selectDueWork(state, context({ records: [...records, ...seatTakenBack] }))` then `.toStrictEqual([{ kind: 'bot', seat: 2 }])` at :334 to :336. Red with `records.at(-1)` put back at due-work.core.ts:195: `expected [] to strictly equal [ { kind: 'bot', seat: 2 } ]` | PASS |
| D02 | 1 and 4: the record of that second answer is not refused | `ignores a seat taken back, which moves nothing on the board` in bot-pace.core.test.ts; `expect(didPlayersSeeTheLastMove(owed, discarded, 2, entry, shift(0))).toBe(true)` at :104. Red with `records.at(-1)` put back at bot-pace.core.ts:155 | PASS |
| D03 | 1: a seat taken back changes no rest, after a turn end and in a live rush | Same test; `expect(selectBotMoment(newTurn, turnEnded, 2)).toBe(shift(BOT_REST_BETWEEN_TURNS_MILLISECONDS))` at :98 and `expect(selectBotMoment(makeRushGame(), rushed, 2)).toBe(shift(BOT_REST_MILLISECONDS))` at :100 | PASS |
| D04 | 5: a fast player never starves the bots | `counts the rest of a live rush from the last bot move or roll, so a fast player never starves the bots` in bot-pace.core.test.ts; `expect(selectBotMoment(rush, played, 2)).toBe(shift(BOT_REST_MILLISECONDS))` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None added or changed | Write paths and state in the revision | `git diff 2ece68653a4b8d9c118807faab260bba3d956359..HEAD --name-status` lists no service, repository or controller. The grep for module-level `Map`, `Set` and `let` finds none in the two source files. The write claim, rows E01 to E05 of the report of 0440, is untouched | PASS |

## Blocking findings

None.

## Non-blocking findings

None.

## Notes

- The run of A01 used the pure functions a wake calls, in the order it calls them, and not the API with a database.
- The assertion of D02 calls `didPlayersSeeTheLastMove` from inside `describe('selectBotMoment')`. Would it be easier to find in the `describe` of its own function?

## Verdict: PASS
