# Technical validation — Friends play Archipel, an original island-settling board game, on their phones

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: [`../plan/plan.md`](../plan/plan.md)
- Branch: claude/festive-knuth-c5cowa
- Base: 305f6fcee70beed82b3b9fa656da448298b9802f
- Run at: 2026-12-23T06:34:34+00:00
- Round: 2
- Reviewed: 809278bb4e6dde84cde6d6fd75b8d9e52a825ae1
- Touched workspaces: `@borso-app/archipel`

Two defects block. Every round-1 finding is fixed as it was stated.

- A bot's offer now throws away an acceptance it already has when one present player stays silent for ten seconds.
- A bot of any level still accepts a trade that lets the partner win that turn, when the win comes from a new defender that cuts the longest road.

This round reads `78a85bdb4..809278bb4`, two commits. `96eba0dae` is new scope: the ten seconds a bot gives players to answer its offer. Its files, which round 1 never read, are walked in categories A and D. No commit message dismisses a round-1 finding.

1 use case routed to /visual-validation; out of scope for this report. It is how the time left on a bot's offer looks on the turn clock.

Paths are under `apps/archipel/` unless they start elsewhere. The failing cases were run through `decideBotAction`, `selectDueWork` and the reducer in a probe file, deleted before this report.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Q.O.D. "Rules the plan had to settle" | "in classic a bot waits up to 10 s for the players it made an offer to" | domain/rules/trade.core.ts, `computeOfferExpiry`; api/src/play/due-work.core.ts:106 | `return state.rush === null && isBotAskingAPlayer ? addSeconds(openedAt, BOT_OFFER_SECONDS) : null;` and `.filter((seat) => !isWaitingForAPlayer(state, absences, seat))` | PASS |
| A02 | Same, and `VOCABULARY.md`, trade offer: "the proposer picks whom to trade with" | After the wait, the bot trades with a seat that accepted | api/src/play/due-work.core.ts:79-95 and :151 | **Failing case.** Classic game. Bot seat 1 offers 1 wood for 1 ore to seats 0 and 2, both present players. Seat 2 accepts at once, seat 0 does not answer. `selectDueWork` returns nothing at 3, 5 and 9 s, though the bot's own decision is already `confirm-trade` with partner 2. At 10 s it returns only `offer-expired`, which removes the offer. No trade happens. The same loss occurs when bot seat 3 accepts and the one human is silent: after the expiry both hands are unchanged and the bot's next move is `end-turn`. The wait ends only when every present player answered, and the expiry then closes the offer before the bot can confirm. Before this commit the offer had no expiry and the bot confirmed (`expiresAt: null` still gives that result). Introduced: this branch. Fix size: one file | FAIL (blocking) |
| A03 | Same | "with the time left on the turn clock" | site/src/lib/turn-clock.core.ts:5-9, site/src/components/organisms/GameScreen.tsx:61 and :177 | `'trade-expiry',` in `TURN_CLOCKS`, read by `const deadline = selectActiveDeadline(view);` and `<TimeLeft deadline={deadline} />` | PASS |
| A04 | Same | The game moves on at the end of the wait with no bot due | site/src/lib/deadline-wake.core.ts:50-54 | `const deadline = selectEarliestDeadline([...input.deadlines, …])`. The `trade-expiry` deadline is in the view, so a client wakes the server for it | PASS |
| A05 | Edge case, a bot answers a trade | "never gives a trade that lets the partner win that turn with what the bot can see" | api/src/bots/turn-gain.core.ts:132-148 and :213-240 | **Failing case.** City expansion, point target 3. Seat 2 holds the longest road, six roads through corners 0, 1, 2, 14, 19, 29, 30, with a settlement on corner 1. Partner seat 1 has 1 point, a settlement on 15, five roads through 14, 15, 16, 17, 3, 4, and the hand `{ wool: 1, wood: 1 }`. It offers 1 wood for 1 ore to bot seat 0, which holds `{ ore: 2, brick: 1, wheat: 1, wool: 1 }`. `countMostPointsInATurn` returns 0 and all twelve level and style pairs accept. Seat 1 confirms, builds a defender on corner 14 for the wool and the ore, cuts the rival road, takes the longest road (+2) and wins. The roads, the buildings and the card count are all in the bot's view. The two exclusions of the spec, cards not yet drawn and cards taken with a hidden card, do not cover it. `measureRoadToBeat` counts a cut by a settlement only. Introduced: this branch for Confirmé and Expert, as round-1 A05. Fix size: one file | FAIL (blocking) |
| A06 | Plan row "bot answers a trade" | `canPartnerWinAfter` is read when a bot answers, offers and confirms | api/src/bots/bot-policy.core.ts, bot-trade.core.ts | `canPartnerWinAfter(view, offer.from, offer) ? 'refuse'`, `if (canPartnerWinAfter(view, partner, terms)) return false;` and `.filter((other) => !canPartnerWinAfter(view, other, { give: receive, receive: give }))` | PASS |
| A07 | Result, "Bots … see what a human sees" | The new count reads the view only | turn-gain.core.ts, road-reach.core.ts | every export takes `view: SeatView` or a `Network` built from it. The partner is read by `handCount`, `developmentCardCount` and `progressCardCount`, never by content | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A05, a partner three points away wins by a city and the longest road | `809278bb4` bot-policy.core.ts and turn-gain.core.ts. The round-1 position is refused at all four levels. A different line is still open, see A05 of this report | PASS |
| R02 | D05, no test for that partner | `809278bb4` bot-policy.core.test.ts:153, `refuses at $level an offer that would let a partner three points from the target win the turn`. It also plays the win through the reducer, `.winner).toBe(1)` | PASS |
| R03 | B03, invariant "no trade it gives lets its partner win" | `809278bb4` INVARIANTS.md now says "never accepts an offer from a partner who could reach the target in one turn with the cards it holds after the trade". It inherits the case of A05 and becomes true with its fix | PASS |
| R04 | B04, false reason on a Stryker disable | `809278bb4` removed `isWinInReach`, `MOST_POINTS_IN_A_TURN` and the comment. expert-search.core.test.ts:250, `searches a turn that can bring five points`, holds the position | PASS |
| R05 | B05, invariant on the timed card | `809278bb4` INVARIANTS.md, "looks for a line that wins this turn before it plays the development card", held by expert-search.core.test.ts:296 | PASS |
| R06 | B06, tournament arguments | `809278bb4` api/scripts/bot-tournament.ts. `abc`, `0` and `4 3` each end on the usage line, and `2 2` plays | PASS |
| R07 | B07, `.setup.ts` suffix | `809278bb4` moved to `api/scripts/bot-tournament.ts`. The plan, the ADR, `knip.json` and `tsconfig.json` follow | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on every `.ts` and `.tsx` file of the round | exit 0, no output | PASS |
| B02 | Assertions limited to `as const` and `as unknown`, no `any` | `grep` on the same files | no match | PASS |
| B03 | Standards checklist: "a definition in a `VOCABULARY.md` … [is] still true" | read against the code | `It leaves out what the view cannot bound: … and a rival road cut by a defender or a progress card.` at VOCABULARY.md:984-986. The view does show whether a defender can cut, by A05: the roads, the free corner and the card count are public. Introduced: this branch; Fix size: one line, with A05 | FAIL (non-blocking) |
| B04 | Standards checklist, the other `reviewer` bullets | changed source, `VOCABULARY.md` and `INVARIANTS.md` read against them | no finding | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/archipel | `pnpm --filter @borso-app/archipel run test:core --changed 78a85bdb485c5e5157876eb8eb63281be99eb524 --coverage --reporter=verbose` | 0. 150 files, 1841 tests, 100% coverage. `turn-gain`, `road-reach`, `bot-trade`, `bot-policy`, `expert-search`, `due-work`, `trade` and `turn-clock` test files are among them | PASS |
| C02 | @borso-app/archipel | `pnpm --filter @borso-app/archipel run test:e2e --changed 78a85bdb485c5e5157876eb8eb63281be99eb524 --reporter=verbose` | 0. 10 files, 138 tests, `play.controller.test.ts` and `play.service.test.ts` included | PASS |
| C03 | @borso-app/archipel | `scripts/mutate-changed.sh 78a85bdb485c5e5157876eb8eb63281be99eb524 apps/archipel` | 0. 12 files, none survived, score 100 | PASS |
| C04 | @borso-app/archipel | `pnpm --filter @borso-app/archipel run typecheck` | 0 | PASS |
| C05 | @borso-app/archipel | every `*.utils.ts` has a sibling `*.utils.test.ts` | none missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | A bot's offer to a player expires after 10 s in classic, and no other offer does | `it('closes by itself an offer a bot makes to a player on its turn, and no other offer')` at domain/rules/trade.core.test.ts:216; `expect(readOfferExpiry(askedByBot, [1, 2])).toBe(addSeconds(MOMENT, BOT_OFFER_SECONDS));` | PASS |
| D02 | The bot holds its turn while a present player has not answered | `it('holds a bot whose offer a present player has not answered, until the offer expires')` at api/src/play/due-work.core.test.ts:314; `expect(selectDueWork(waiting, chaining)).toStrictEqual([]);` | PASS |
| D03 | A seat that accepted gets its trade though another player stays silent | (none found). Every waiting case of due-work.core.test.ts:314 uses a refusal, `answers: [refusedBy(3)]`, so nothing fails on A02 | FAIL (blocking) |
| D04 | The turn clock shows the time left on the offer | `it('reads the turn timer, the build window or the end of an offer, not the others')` at site/src/lib/turn-clock.core.test.ts:17; `kind: 'trade-expiry', offer: 1, at: MOMENT` then `.toBe(MOMENT)` | PASS |
| D05 | A bot refuses a partner who can win by a city and the longest road | bot-policy.core.test.ts:153; `answer: { kind: 'refuse' }` at each level | PASS |
| D06 | A bot refuses a partner who can win by cutting a rival road with a defender | (none found). `it('needs one road more than the longest rival road, unless a corner in its reach can cut it')` in turn-gain.core.test.ts cuts with a settlement only | FAIL (blocking) |
| D07 | A bot goes on trading with a partner far from the target | `accepts at $level the same offer from the same partner while the target is out of its reach` at bot-policy.core.test.ts:168; `answer: { kind: 'accept' }` | PASS |
| D08 | A bot's own offer and confirmation follow the same rule, on the terms of a counter-offer too | `it('is judged on the terms of its counter-offer, not on those of the offer')` at bot-trade.core.test.ts:247; `expect(confirmWith(2)).toBe('withdraw-trade');`. And :265; `recipients: [1, 3]` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | Write paths | Does the round's diff write to a database? | No `*.service.ts`, `*.repository.ts` or `*.controller.ts` file is in it. The new expiry is a field of the reduced state, written by the existing commit path | PASS |
| E02 | Module state | Per-process state | No module-level `let`, `Map` or cache is added. `TURN_CLOCKS` and `RUSH_CLOCKS` are read-only sets | PASS |

## Blocking findings

- A02 — an acceptance is lost when one present player lets a bot's offer run out: the bot never confirms and the offer expires.
- D03 — no test has one seat accept while another stays silent.
- A05 — every bot level accepts a trade that lets the partner cut the longest road with a new defender and win that turn.
- D06 — no test covers a partner who cuts a rival road with a defender.

## Non-blocking findings

- B03 — the vocabulary says the view cannot bound a road cut by a defender, and it can.

## Notes

- Should a card stolen by an active defender count? In a run with the city expansion and a target of 2, partner seat 1 had 1 point, a settlement on 30, an active defender beside the robber, and four cards after the trade. All twelve level and style pairs accepted. The partner chased the robber, stole the ore of seat 2, built a city and won. The spec leaves out cards "yet to draw" and cards taken "with a card it holds hidden". A defender is on the board, so neither names this case clearly. Counting one more card for a ready defender beside the robber would close it.
- The spec sentence on bot trades was narrowed in `809278bb4`, from "never gives a trade that lets the partner win" to that turn, with what the bot can see and two exclusions. The line does not say who decided it. Did the operator agree, or is it a session default to label as the others are?
- The ADR's new figures, 53.5 to 75 % of wins and no game out of 3,000 ended on the turn of a trade, were not reproduced.

## Verdict: FAIL
