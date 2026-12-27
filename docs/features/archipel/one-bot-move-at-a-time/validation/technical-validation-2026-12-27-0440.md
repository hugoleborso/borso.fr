# Technical validation — Archipel plays one bot move at a time

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none
- Branch: claude/one-bot-move-at-a-time
- Base: 8ea69dfb25f0281bd066d24999281426c92376c6
- Run at: 2026-12-27T04:44:18+00:00
- Round: 1
- Reviewed: 8c09c9b522587049cc778b364382221b11fbee9d
- Touched workspaces: @borso-app/archipel

0 use cases routed to /visual-validation; out of scope for this report. The spec is in the short form and rules out any screen. Its *Success* figure is read in production after the merge, so it has no row. Files are taken from the diff.

Paths below are relative to `apps/archipel/api/src/play/` unless they start with `apps/` or `docs/`.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Behaviour 1 | A bot's record is refused until the last move has rested, whichever code asks | record-draft.core.ts:36 | `actor.kind === 'bot' && !didPlayersSeeTheLastMove(state, context.records, actor.seat, entry, context.at)` then `return { kind: 'too-soon' }`. `applyEntry` has one caller outside tests, play.service.ts:72, and `game_action` one insert, `apps/archipel/api/src/games/games.repository.ts:297`, reached from there | PASS |
| A02 | Behaviour 1 | 1.5 s after a move, 2.5 s after a roll | bot-pace.core.ts:32 | `if (ROLLS.has(type)) return BOT_REST_AFTER_ROLL_MILLISECONDS;` with the constants 1500 and 2500 at lines 5 to 6 | PASS |
| A03 | Behaviour 1 | 2.5 s between two turns | bot-pace.core.ts:33 and :97 | `const isTurnStarting = state.phase === 'roll' && TURN_ENDS.has(type);` reads only the very last record. Failing case, run on the API with a local Postgres: classic game, seat 0 taken over by `turn-timer`, seat 1 a bot. A wake at 5000 ms writes `end-turn` (bot, seat 0) then `seat-resumed` (clock) at the same moment. A wake at 6500 ms writes `roll` (bot, seat 1), 1.5 s after the turn ended, where the spec asks for 2.5 s (7500 ms). `listResumptions` writes that `seat-resumed` in the same wake as the `end-turn`, so this happens at the end of each classic turn a bot finishes for a timed-out player when a bot plays next. Introduced: pre-existing in the date, now also in the new refusal, which shares `computeBotMoment` | FAIL (blocking) |
| A04 | Behaviour 2 | A bot whose offer expired on a silent player plays one move, then rests | record-draft.core.ts:36, due-work.core.ts `fitToOwnOffer` | The bot stays due at `expiresAt`, and the second attempt of the same wake is refused. Probe: one wake wrote `buy-development-card` then `offer-expired`, with `"play.bot_moves_too_soon":1` | PASS |
| A05 | Behaviour 3 | Three clients that wake the server at once get one bot move | play.service.ts:87 | `didAppendRecord(executor, { code, from: loaded.state.revision, … })`, and `if (!isAppended) throw new RevisionTakenError(…)` starts again from the new last record, which has not rested | PASS |
| A06 | Behaviour 4 | The answer another bot just gave needs no rest, and nothing else passes with it | bot-pace.core.ts:127 | `last.action.type === entry.type && readAnsweredOffer(last.action) === readAnsweredOffer(entry) && isOwingTheSameAnswer(state, last, bot)` | PASS |
| A07 | Behaviour 4 | The close of the bot's own expired offer needs no rest | bot-pace.core.ts:134 | `if (entry.type !== 'confirm-trade' && entry.type !== 'withdraw-trade') return false;` then `Date.parse(expiresAt) <= Date.parse(moment)` | PASS |
| A08 | Behaviour 4 | A steal with one victim needs no rest | bot-pace.core.ts:141 | `return entry.type === 'steal' && findForcedSteal(state) !== null;` | PASS |
| A09 | Behaviour 5 | In a live rush the rest ignores what a player plays | bot-pace.core.ts:96 | `records.findLast((record) => !isPlayedByHand(record)) ?? last` | PASS |
| A10 | Behaviour 5 | In a live rush the rest runs from the last **bot move or roll** | bot-pace.core.ts:85 | `return record.actor.kind === 'seat';` keeps every clock record, not only the roll. Failing case, read from the code and not run: live rush, a bot moves at 0 ms, a player takes a taken-over seat back at 1000 ms, which writes `seat-resumed` as `clock`. The next bot move is refused until 2500 ms, where the spec dates it at 1500 ms. The bots are late by one rest and are not starved. Introduced: pre-existing. Same function as A03 | FAIL (non-blocking) |
| A11 | Behaviour 6 | A refused move leaves the game as it was | play.service.ts:81 | `return { seen: loaded, loaded, isApplied: false, refusal: null, actor: null };` comes before `didAppendRecord` | PASS |
| A12 | Behaviour 6 | The wide event counts it in `play.bot_moves_too_soon` | play.service.ts:80 | `countInWideEvent('play.bot_moves_too_soon', 1);` Probe on the wake of behaviour 2 printed `"play.bot_moves_too_soon":1` | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist: "checks that a definition in a `VOCABULARY.md` and a rule in an `INVARIANTS.md` are still true" | read in full | `A bot rests after the last move, whoever made it, and longer after a roll and between two turns.` at INVARIANTS.md:15 is false in the case of A03. Introduced: pre-existing; Fix size: none of its own, the fix of A03 makes it true | FAIL (non-blocking) |
| B02 | Standards checklist: "checks that each test named under a rule asserts that rule" | the two `Held by` lines the branch adds | record-draft.core.test.ts:110 asserts `too-soon` before the rest, and play.controller.test.ts:544 asserts the one move | PASS |
| B03 | Standards checklist: the other `reviewer` bullets on naming, purity, typing, backend, database and disable comments | play.service.ts, record-draft.core.ts, bot-pace.core.ts, due-work.core.ts, bot-driver.core.ts, VOCABULARY.md and INVARIANTS.md read in full, against blueprints `core-decision` and `service-orchestration` | No finding. The two `Stryker disable` reasons (bot-pace.core.ts:116 and :136) were checked by reading and hold. The new wide-event field is a count and identifies nobody | PASS |
| B04 | Type assertions limited to `as const` and `as unknown`, no `any` | `grep -nw any` and `grep -nE '\bas [A-Za-z]'` on the changed `.ts` files | Matches are test titles, one `import * as`, and `as const` | PASS |
| B05 | Lint and types | `pnpm exec oxlint apps/archipel/api/src/play`, `pnpm --filter @borso-app/archipel run typecheck` | oxlint printed no finding; typecheck exit 0 | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/archipel | `scripts/pre-push-passed.sh 8ea69dfb25f0281bd066d24999281426c92376c6` | 1 | PASS (no gate recorded for this commit, so both suites were run below) |
| C02 | @borso-app/archipel | `pnpm --filter @borso-app/archipel run test:core --changed 8ea69dfb25f0281bd066d24999281426c92376c6 --coverage --reporter=verbose` | 0 | PASS (5 files, 82 tests, among them `bot-pace`, `due-work`, `record-draft`, `outcome-draw` and `bot-driver`; coverage 100 %) |
| C03 | @borso-app/archipel | `pnpm --filter @borso-app/archipel run test:e2e --changed 8ea69dfb25f0281bd066d24999281426c92376c6 --reporter=verbose` | 0 | PASS (12 files, 149 tests, `play.controller.test.ts` among them) |
| C04 | @borso-app/archipel | each `*.utils.ts` has a sibling `*.utils.test.ts` | 0 | PASS (none missing) |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 1: refused until the last move has rested, whoever asks | `writes no second move of a bot before the first has rested, whoever asks for it` at record-draft.core.test.ts:95; `expect(writeAfter(BOT_REST_MILLISECONDS - 1)).toStrictEqual({ kind: 'too-soon' })` at :111 | PASS |
| D02 | 1: 2.5 s after a roll or between two turns | `rests after the last move, whoever made it, longer after a roll and between two turns` at bot-pace.core.test.ts:60; `.toStrictEqual([BOT_REST_AFTER_ROLL_MILLISECONDS, BOT_REST_AFTER_ROLL_MILLISECONDS])`, then `BOT_REST_BETWEEN_TURNS_MILLISECONDS` for three turn ends. The refusal shares `computeBotMoment` with it. No test puts a clock record after the turn end, which is the case of A03 | PASS |
| D03 | 2: one move after the offer expired | `writes one move of a bot whose offer ran out on a silent player, then rests` at play.controller.test.ts:526; `toMatchObject([{ actor: { kind: 'bot', seat: BOT_SEAT }, … }, { actor: { kind: 'clock' }, … }])` at :544. Red when the guard of `applyEntry` was switched off | PASS |
| D04 | 2: then rests like any other | Same test: the wake of the expiry holds one bot record (:544), and the wake `BOT_REST_MILLISECONDS` later adds one, `toMatchObject([{ actor: { kind: 'bot' } }])` at :550 | PASS |
| D05 | 3: three clients at once get one bot move | `writes one bot move when three clients wake the server at the same moment` at play.controller.test.ts:511; `toMatchObject([{ actor: { kind: 'bot' } }])` at :523 | PASS |
| D06 | 4: the answer another bot just gave | `lets bots that owe the same answer as the bot that just gave it answer at once` at bot-pace.core.test.ts:133; `expect(isWritten({ state: offered(), last, entry: refusal })).toBe(true)`. End to end, `has two bots answer one offer in the same wake` at play.controller.test.ts:553 | PASS |
| D07 | 4: the close of the bot's own expired offer | `lets a bot close its offer the moment it expires, and play nothing else with it` at bot-pace.core.test.ts:188; `toStrictEqual([true, true])` at :196 | PASS |
| D08 | 4: a steal with one victim | `lets the server make a steal with one victim at once, and no other move beside it` at bot-pace.core.test.ts:207; `expect(isWritten({ state: forced, last, entry: steal })).toBe(true)` | PASS |
| D09 | 4: a bot due for one of them cannot play another move with it | `entry: ROAD` held in each of the tests above, for example `expect(isWrittenAtExpiry(MOMENT, ROAD)).toBe(false)` at bot-pace.core.test.ts:203 and `isWritten({ state: forced, last, entry: ROAD })` at :214 | PASS |
| D10 | 5: a fast player never starves the bots | `counts the rest of a live rush from the last bot move or roll, so a fast player never starves the bots` at bot-pace.core.test.ts:84; `expect(selectBotMoment(rush, played, 2)).toBe(shift(BOT_REST_MILLISECONDS))` at :87 | PASS |
| D11 | 6: a refused move leaves the game as it was | play.controller.test.ts:544, the wake holding a refused move, lists exactly the two records written | PASS |
| D12 | 6: the wide event counts it in `play.bot_moves_too_soon` | (none found) `grep -rn too_soon apps/archipel` finds only play.service.ts:80. With that line deleted, the back-e2e tests of `api/src/play` and `app.test.ts` stay green (34 of 34), so a wake with a refused move can lose its count unseen | FAIL (blocking) |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | `advanceGame` → `appendChosen` → `didAppendRecord` (play.service.ts:87) | Check-then-write: the rest is decided from records read earlier | Held by one conditional write, `.where(and(eq(gameTable.code, claim.code), eq(gameTable.revision, claim.from))).returning(…)` at `apps/archipel/api/src/games/games.repository.ts:293`. Any new record moves the revision, so a decision on stale records loses the claim and is taken again. `game_action` also has the primary key `(gameCode, revision)` | PASS |
| E02 | Same path | Concurrent proof | play.controller.test.ts:511 fires three wakes with `Promise.all` and asserts the log. With the revision condition removed from the `UPDATE`, it went red in 2 runs of 3, so the wakes do overlap | PASS |
| E03 | `playAction`, `resumeSeat`, `startGame` → `appendChosen` | Check-then-write | Same claim as E01. Their actors are `seat` or `clock`, so the new rule does not apply to them | PASS |
| E04 | `appendForcedSteal` (play.service.ts:105) | Check-then-write | Same transaction and same claim, from the revision the first record just wrote | PASS |
| E05 | Per-process state | Module-level state added by the diff | None. The grep finds only constant `ReadonlySet`s in bot-pace.core.ts and due-work.core.ts | PASS |

## Blocking findings

- A03 — After a bot ends the turn of a timed-out player, the next bot rolls 1.5 s later and not 2.5 s, because the `seat-resumed` record written in the same wake hides the end of the turn.
- D12 — No test reads `play.bot_moves_too_soon`. Deleting the line that counts it leaves the tests green.

## Non-blocking findings

- A10 — In a live rush any clock record, such as a seat taken back, restarts the rest of the bots, where the spec names only a bot move or a roll.
- B01 — The invariant "longer between two turns" is false in the case of A03.

## Notes

- A03 and A10 have one place in common, the choice of the record the rest runs from (bot-pace.core.ts:94). An existing test, play.controller.test.ts:338, expects a rest after `seat-taken-over`. The spec does not say whether a takeover counts as a move. Should it?

## Verdict: FAIL
