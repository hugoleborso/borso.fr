# Technical validation — Archipel plays one bot move at a time

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none
- Branch: claude/one-bot-move-at-a-time
- Base: 8ea69dfb25f0281bd066d24999281426c92376c6
- Run at: 2026-12-27T04:52:23+00:00
- Round: 2
- Reviewed: 2ece68653a4b8d9c118807faab260bba3d956359
- Touched workspaces: @borso-app/archipel

This round reads only `git diff 8c09c9b522587049cc778b364382221b11fbee9d..HEAD`, one commit. The rows on the rest of the spec stand in [`technical-validation-2026-12-27-0440.md`](technical-validation-2026-12-27-0440.md). The fix also amended behaviours 1 and 5 of the spec, so categories A and D hold one row per amended claim. No commit message dismisses a round-1 finding.

0 use cases routed to /visual-validation; out of scope for this report.

Paths below are relative to `apps/archipel/api/src/play/` unless they start with `apps/` or `docs/`.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Behaviours 1 and 4, amended | "A seat taken back is not a move, so it changes no rest" | bot-pace.core.ts:88 and :155 | The fix skips `seat-resumed` in `computeBotMoment` only. `isOwingTheSameAnswer` still receives the very last record, from `const last = records.at(-1);` (bot-pace.core.ts:155) and from `isOwingTheSameAnswer(state, records.at(-1), deadline.seat)` (due-work.core.ts:193), and returns false when that record is the clock's. Failing case, run on the real `selectDueWork`, `resolveDueEntry` and `applyEntry`: rush game, a seven at 0 ms, players 1 and 2 both owe a discard and stay silent. At 30000 ms both seats are taken over. At 31500 ms the bot of seat 1 discards, then `seat-resumed` for seat 1 is written in the same wake. The bot of seat 2 discards at 33000 ms, where behaviour 4 gives this answer no rest, so 31500 ms. Introduced: pre-existing order of the records; the sentence it breaks is new in this commit | FAIL (blocking) |
| A02 | Behaviour 1, amended | "A seat taken over by its bot counts as a move" | bot-pace.core.ts:99 | `(record) => !isSeatTakenBack(record) && !(isRush && isPlayedByHand(record))` keeps `seat-taken-over`. In the run of A01 the first discard comes 1500 ms after the takeover | PASS |
| A03 | Behaviour 5, amended | In a live rush the rest runs from the last bot move or the last event of the clock | bot-pace.core.ts:85 | `return record.actor.kind === 'seat';` drops only what a player played, and :89 drops a seat taken back | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A03 (blocking), a bot rolls 1.5 s after the end of the turn of a timed-out player | `2ece68653` bot-pace.core.ts:99. Same scenario run again: `end-turn` and `seat-resumed` at 1500 ms, `roll` of the next bot at 4000 ms, so 2.5 s. With `isSeatTakenBack` forced to false the roll comes back to 3000 ms | PASS |
| R02 | D12 (blocking), no test reads `play.bot_moves_too_soon` | `2ece68653` play.controller.test.ts:551, `expect(refusals).toStrictEqual([1]);`. With the counting line of play.service.ts:80 deleted, the test goes red: `expected [] to strictly equal [ 1 ]` | PASS |
| R03 | A10 (non-blocking), a seat taken back restarts the rest of a live rush | `2ece68653` bot-pace.core.ts:99, and behaviour 5 now names the events of the clock. bot-pace.core.test.ts:100 asserts the case of the finding | PASS |
| R04 | B01 (non-blocking), the invariant "longer between two turns" was false | `2ece68653`, made true by the fix of R01 | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist: "checks that a definition in a `VOCABULARY.md` and a rule in an `INVARIANTS.md` are still true" | INVARIANTS.md read in full | `Bots that owe an answer to the same question answer in the same wake.` at INVARIANTS.md:32 is false in the case of A01. Introduced: pre-existing; Fix size: none of its own, the fix of A01 makes it true | FAIL (non-blocking) |
| B02 | Standards checklist: "checks that each test named under a rule asserts that rule" | the `Held by` line the commit adds, INVARIANTS.md:20 | bot-pace.core.test.ts:94 asserts the unchanged moment after a turn end and in a live rush | PASS |
| B03 | Standards checklist: the other `reviewer` bullets on naming, purity, typing and comments | bot-pace.core.ts, the one source file changed, read in full against blueprint `core-decision` | No finding | PASS |
| B04 | Type assertions limited to `as const` and `as unknown`, no `any` | `grep -nw any` and `grep -nE '\bas [A-Za-z]'` on the three changed `.ts` files | Matches are test titles, one `import * as`, and `as const` | PASS |
| B05 | Lint and types | `pnpm exec oxlint apps/archipel/api/src/play`, `pnpm --filter @borso-app/archipel run typecheck` | Exit 0 and exit 0 | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/archipel | `scripts/pre-push-passed.sh 8c09c9b522587049cc778b364382221b11fbee9d` | 1 | PASS (it printed no gate, so both suites were run below) |
| C02 | @borso-app/archipel | `pnpm --filter @borso-app/archipel run test:core --changed 8c09c9b522587049cc778b364382221b11fbee9d --coverage --reporter=verbose` | 0 | PASS (5 files, 83 tests, `bot-pace.core.test.ts` among them; coverage 100 %) |
| C03 | @borso-app/archipel | `pnpm --filter @borso-app/archipel run test:e2e --changed 8c09c9b522587049cc778b364382221b11fbee9d --reporter=verbose` | 0 | PASS (12 files, 149 tests, `play.controller.test.ts` among them) |
| C04 | @borso-app/archipel | each `*.utils.ts` has a sibling `*.utils.test.ts` | 0 | PASS (none missing) |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 1: a seat taken back changes no rest, after a turn end and in a live rush | `ignores a seat taken back, which moves nothing on the board` at bot-pace.core.test.ts:94; `expect(selectBotMoment(newTurn, turnEnded, 2)).toBe(shift(BOT_REST_BETWEEN_TURNS_MILLISECONDS))`. Red when `isSeatTakenBack` returns false | PASS |
| D02 | 1 and 4: a seat taken back between two bots that owe the same answer | (none found) The tests at bot-pace.core.test.ts:142 and :160 pass one record only, the answer itself. This is the missing test of A01 | FAIL (blocking) |
| D03 | 1: a seat taken over by its bot counts as a move | `gives a seat that owes the discard and the blocker of a seven a whole delay for each` at due-work.core.test.ts:523; `{ second: 32, type: 'discard' }` at :529 after a takeover at second 30. Red when `seat-taken-over` is skipped too | PASS |
| D04 | 5: in a live rush the rest runs from the last event of the clock | `gives each step of a decision no seven raised a whole delay too` in due-work.core.test.ts; `{ second: 32, type: 'move-blocker' }` after a takeover at second 30. Red when a live rush keeps only the records of bots | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None added or changed | Write paths and state since round 1 | `git diff 8c09c9b522587049cc778b364382221b11fbee9d..HEAD --name-status` lists no service, repository or controller, only their test. The commit adds no module-level state. Rows E01 to E05 of round 1 stand | PASS |

## Blocking findings

- A01 — When two silent players owe the same discard, the seat given back after the first discard makes the second bot wait 1.5 s, where the spec says a seat taken back changes no rest and this answer needs none.
- D02 — No test puts a seat taken back between two bots that owe the same answer.

## Non-blocking findings

- B01 — The invariant "Bots that owe an answer to the same question answer in the same wake" is false in the case of A01.

## Notes

- A01 and D02 are one defect. It makes a bot late, never early, so it does not touch the figure under *Success*. Both places that read the last record for a shared answer need the same choice, bot-pace.core.ts:155 and due-work.core.ts:193.
- The run of A01 used the pure functions the wake calls, in the order the wake calls them, and not the API with a database.

## Verdict: FAIL
