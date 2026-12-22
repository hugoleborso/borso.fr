# Technical validation — Friends play Archipel, an original island-settling board game, on their phones

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: [`../plan/plan.md`](../plan/plan.md)
- Branch: claude/festive-knuth-c5cowa
- Base: d8fae11dba5eae81108e28bc448d5db8122776f9
- Run at: 2026-12-22T12:19:49+00:00
- Round: 2
- Reviewed: 2c2503630291a9e2dfb961fb82444fc296893fcb
- Touched workspaces: `@borso-app/archipel`

Two blocking defects, both in new scope. One player can end with two seats when a sign-in overlaps another claim. In a rush, a sheet that asks for cards loses the player's picks each time another seat plays. The four blocking findings of round 1 are fixed.

This round reads the diff since the SHA round 1 reviewed. The commits carry new scope, so categories A and D also cover it: one seat per player across devices, the card explanations, the board marks, the carved pieces and the new font. `main` was merged above the base, so the feature's files come from the first-parent commits that are not merges.

7 use cases routed to /visual-validation; out of scope for this report. They are the look of the carved pieces and their outline, the relief of the robber and the pirate, a road tucked under the buildings, the look of the brass and light marks, the lift of the chosen spot, the font, and the two-line card sentence at 375 px with nothing moving.

Paths are under `apps/archipel/` unless they start elsewhere. The probes were removed before this report.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Q.O.D. rush decision | "A card, a knight, a defender's move or a barbarian attack never pauses the clock" | domain/rush/rush-handlers.core.ts:109-114, domain/combinations/rush-roll.core.ts:47 | `phase: 'rush-live',` after every live action, and `if (sumDice(dice) === BLOCKER_TOTAL) return settleRushVictory(pauseRush(settled, owed), roller);` is the only pause of a roll | PASS |
| A02 | Q.O.D. rush decision | "The seat that owes the decision answers it before its next action" | domain/rush/rush-handlers.core.ts:78-83 | `const index = state.pending.findIndex((decision) => decision.seat === seat);` then `...viewAsTurn(state, seat, 'awaiting-decisions')` | PASS |
| A03 | Q.O.D. rush decision | "every other seat keeps playing", while the owing seat answers | site/src/components/organisms/DecisionSheets.tsx:65, 80, 91, 102 | `key={view.revision}`. Every action of any seat raises the revision, so the sheet remounts and drops its picks. Failing case: in a live rush seat 0 owes 4 cards after a sabotage and has picked 4. Seat 1 trades with the bank. The probe read `4/4` before the new revision and `0/4` after it. A progress card picked in `ChoiceSheet` went from 1 pressed option to 0. The key was there before, but until this branch other seats did not play freely while a decision was open | FAIL (blocking) |
| A04 | Q.O.D. rush decision | "a decision left without an answer is settled for the seat after the delay" | domain/rush/rush-clock.core.ts:66-70, api/src/play/due-work.core.ts:135-142 | `const settledAt = addSeconds(occurredAt, TAKEOVER_GRACE_MILLISECONDS / MILLISECONDS_PER_SECOND);` and `.map((seat): Deadline => ({ kind: 'turn-timer', seat, at: settledAt }))` | PASS |
| A05 | Q.O.D. rush decision | "A seat that owes cards cannot spend them first" | domain/rush/rush-handlers.core.ts:90-93 | `const held = listHeldCards(state, seat, action);` then `changeHands({ … pending: [] }, held, removeCards)` | PASS |
| A06 | Q.O.D. progress card | "Only when it changes something" | domain/cities/progress-card.core.ts:57-87, progress-science.core.ts:41, progress-trade.core.ts:83, 102 | `isHeldElsewhere ? null : 'invalid-choice'`, `hasIdle ? null : 'invalid-choice'`, `tokens.size === 1 ? 'invalid-choice' : null`, `isAlreadyCheap ? 'invalid-choice' : null` | PASS |
| A07 | Q.O.D. progress card | "A forced exchange needs a resource to give back" | domain/cities/progress-trade.core.ts:34 | `.slice(0, countResources(state, seat));` | PASS |
| A08 | Q.O.D. progress card | "A pair of dice can be chosen only when the deck of balanced dice still holds it" | domain/cities/progress-science.core.ts:27 | `isFree && hasPair(state.decks.balancedDice ?? EVERY_DICE_PAIR, dice) ? null : 'invalid-choice'` | PASS |
| A09 | Q.O.D. progress card | "A defender chased from a corner cannot return to that corner on the same card" | domain/cities/defender-moves.core.ts:99 | `if (destination === from) return 'spot-not-legal';` | PASS |
| A10 | Q.O.D. progress card | "The merchant stands visibly on its tile, in the colour of the seat that holds it" | site/src/components/organisms/board-scene.core.ts:112-113, BoardDrawing.tsx:113 | `at: placeMerchant(requireTileLayout(layout, merchant.tile)), paint: paintPlayerColour(selectSeatColour(seatColours, merchant.seat))` | PASS |
| A11 | Q.O.D. own table link | "Their own seat, on whatever device their session is open" | site/src/lib/queries/game.queries.ts:79, api/src/games/seat-claim.service.ts:133-150 | `if (token === null) return await openOwnSeat(queryClient, code);` and `const seat = await openSeatOfPlayer(executor, game.code, playerId, tokenHash, now);` | PASS |
| A12 | Q.O.D. own table link | "One account holds one seat per game" | api/src/accounts/accounts.repository.ts:113-128 | Holds one request at a time. Two seats for one account under concurrency, with the failing case in E01 | FAIL (blocking) |
| A13 | Q.O.D. own table link | "the history shows a game once" | api/src/history/history.repository.ts:24, 32 | `min(${seatTable.seatIndex})` with `.groupBy(seatTable.gameCode, gameTable.finishedAt, gameTable.createdAt)` | PASS |
| A14 | Data, `seat_token` | "one row per device … kept with the game and removed when the player leaves the table before the start" | api/src/games/games.schema.ts:67-76, games.repository.ts:226 | `primaryKey({ columns: [table.gameCode, table.tokenHash] })` and `await dropSeatTokens(executor, seat);` in `releaseSeat` | PASS |
| A15 | Q.O.D. card on tap | "its name and one short sentence on what it does, in the sheet that holds it", with the reason of a refusal | site/src/components/organisms/DevelopmentCardSheet.tsx:87, cities/ProgressCardSheet.tsx:99 | `<CardHelp name={name} sentence={sentence} reason={reason} />` | PASS |
| A16 | Q.O.D. card on tap | "every sheet that shows its owner a card of these two families as a choice explains it the same way" | site/src/components/organisms/ChoiceSheet.tsx:65 | `{isExplained ? <CardHelp name={name} sentence={sentence} /> : null}` | PASS |
| A17 | Q.O.D. what can be touched | Light for the robber and a road, brass elsewhere, the pirate follows the robber | site/src/components/organisms/board-marks.core.ts:137 | `isDimmed: edges.length > 0 \|\| tiles.some((mark) => mark.treatment === 'lamp'),` | PASS |
| A18 | Q.O.D. what can be touched, mockup choices | "with no number and no spot put forward", the harvest score withdrawn | domain/views/INVARIANTS.md | The rule "sees the harvest score of every legal corner, the best three marked" is removed, and a search of the app finds no `harvestHint` or `selectBestHarvest` | PASS |
| A19 | Q.O.D. visual direction, ADR-2026-12-20T0959 | Modern Antiqua replaces Bree Serif | package.json:35, site/src/styles/tokens.css:117 | `"@fontsource/modern-antiqua": "5.3.1"` and `--font-display: 'Modern Antiqua', 'Georgia', serif;` | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A03, a chosen pair no longer in the balanced deck throws at the roll | `8b1908214` domain/cities/progress-science.core.ts:27 | PASS |
| R02 | A04, a progress card pauses the rush | `8b1908214` domain/rush/rush-handlers.core.ts:109-114, and the spec row on rush decisions | PASS |
| R03 | B03, six progress cards are spent for no effect | `8b1908214` domain/cities/progress-card.core.ts:57-87, progress-science.core.ts:41, progress-trade.core.ts:83, 102 | PASS |
| R04 | D09, no test of chosen dice with balanced dice | `8b1908214` domain/cities/progress-science.core.test.ts:58 | PASS |

No commit message dismisses a round-1 finding. The two non-blocking ones, A05 on card names and B04 on the empty decks, are fixed too.

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the feature's 199 changed `.ts` and `.tsx` files | exit 0, no output | PASS |
| B02 | Assertions limited to `as const` and `as unknown`, no `any` | `grep -nP '\bany\b'` and a grep for other `as` forms on the same files | only prose in three comments | PASS |
| B03 | Standards checklist: "a rule in an `INVARIANTS.md` [is] still true" (01-naming) | read against the code, probed | "One player holds at most one seat of a game, even when two of their phones claim at the same moment" at api/src/games/INVARIANTS.md:30, and the matching rule at api/src/accounts/INVARIANTS.md:24. False when a sign-in is one of the two requests, see E01. Introduced: this branch. Fix size: one file | FAIL (blocking) |
| B04 | Standards checklist, the other `reviewer` bullets | changed source files read against them, within the limit stated in Notes | no other finding | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/archipel | `pnpm --filter @borso-app/archipel exec vitest run --project core --changed d8fae11dba5eae81108e28bc448d5db8122776f9 --coverage --reporter=verbose` | 0. 185 files, 2102 tests, 100% coverage on every gated file | PASS |
| C02 | @borso-app/archipel | `pnpm --filter @borso-app/archipel run test:e2e --changed d8fae11dba5eae81108e28bc448d5db8122776f9 --reporter=verbose` | 0. 11 files, 129 tests, `games.controller.test.ts`, `accounts.controller.test.ts` and `history.controller.test.ts` included | PASS |
| C03 | @borso-app/archipel | `scripts/mutate-changed.sh d8fae11dba5eae81108e28bc448d5db8122776f9 <the feature's gated files>` | 0. Mutation score 100, "every mutation run passed (1 run(s))" | PASS |
| C04 | @borso-app/archipel | `pnpm typecheck` | 0 | PASS |
| C05 | @borso-app/archipel | every `*.utils.ts` has a sibling `*.utils.test.ts` | none missing | PASS |
| C06 | other full-stack apps | `git diff d8fae11dba5eae81108e28bc448d5db8122776f9 HEAD -- pnpm-lock.yaml` | Only `@fontsource/bree-serif` replaced by `@fontsource/modern-antiqua`, an Archipel dependency, so no other app's core run is due | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | A knight does not pause the rush, others play, its seat answers first | `it('leaves the clock running for a knight, whose seat moves the blocker before its next action')` at domain/rush/rush-handlers.core.test.ts:194; `]).toEqual(['wrong-phase', 'wrong-phase', null, 'wrong-phase']);` :213 | PASS |
| D02 | A card does not pause the rush | `it('never pauses for a progress card, whose victim alone waits')` at domain/combinations/rush-roll.core.test.ts:233; `expect([sabotaged.phase, …]).toEqual(['rush-live', …])` :245 | PASS |
| D03 | A barbarian attack does not pause the rush | `it('produces at once while the seat the barbarians beat still owes its city, and the clock runs on')` at rush-roll.core.test.ts:147; `'rush-live', { kind: 'running', nextRollAt: secondsLater(60) }` :163 | PASS |
| D04 | A 7 pauses, and an owed decision waits aside | `it('pauses while a knight waits, sets its move aside and gives it back once the seven is settled')` at rush-handlers.core.test.ts:374; `{ kind: 'paused', setAside: [waiting] }` :380 | PASS |
| D05 | An unanswered decision is settled after the delay | `it('settles a decision left without an answer after the delay of an absent seat, counted once')` at rush-handlers.core.test.ts:229; `expect(knighted.deadlines).toEqual([roll, delay]);` :234. The bot then answers, api/src/play/due-work.core.test.ts:276; `{ kind: 'bot', seat: 1 }` :285 | PASS |
| D06 | A seat that owes cards cannot spend them | `it('keeps playing but spends none of its cards until the other seat took them')` at domain/combinations/owed-decision.core.test.ts:190; `expect(refusalAt(robbed, 1, TRADE)).toBe('insufficient-resources');` :193 | PASS |
| D07 | A player answers an owed decision while other seats play | (none found). No test gives `DecisionSheets` a new revision after a pick. This is A03 | FAIL (blocking) |
| D08 | A levy nobody can pay is refused | `it('refuses a levy of a card no other seat holds')` at domain/cities/progress-card.core.test.ts:73; `]).toEqual(['invalid-choice', 'invalid-choice']);` :87 | PASS |
| D09 | Free roads with nowhere to go are refused | `it('refuses the free roads a seat could not lay')` at progress-card.core.test.ts:55; `.toBe('spot-not-legal')` :70 | PASS |
| D10 | Activating defenders with none idle is refused | `it('refuses to activate defenders when the seat has none left idle')` at progress-card.core.test.ts:90; `).toBe('invalid-choice');` :100 | PASS |
| D11 | A swap of two equal numbers is refused | `it('refuses to swap two tiles that show the same number')` at progress-science.core.test.ts:101; `).toBe('invalid-choice');` :112 | PASS |
| D12 | The merchant on its own tile and an already cheap trade are refused | progress-trade.core.test.ts:106; `expect(refusalOf(table, 0, place)).toBe('spot-not-legal');` :111, and :117; `.toBe('invalid-choice')` :125 | PASS |
| D13 | A forced exchange needs a resource to give back | `it('asks no more seats than the player has resources to give back, and refuses an exchange of nothing')` at progress-trade.core.test.ts:52; `'invalid-choice'` :65 | PASS |
| D14 | Chosen dice must still be in the balanced deck | `it('refuses with balanced dice a pair the deck no longer holds, so the coming roll always applies')` at progress-science.core.test.ts:58; `]).toEqual(['invalid-choice', 'invalid-choice']);` :74 | PASS |
| D15 | A chased defender cannot return to its corner | `it('displaces an opponent defender on the player network, and its owner moves it')` at progress-politics.core.test.ts:89; `expect(refusalOf(displaced, 2, { type: 'relocate-defender', to: 2 })).toBe('spot-not-legal');` :103 | PASS |
| D16 | The merchant stands on its tile in its holder's colour | `it('stands the merchant on its tile in the colour of its holder, clear of the token and the robber')` at site/src/components/organisms/board-scene.core.test.ts:91; `paint: paintPlayerColour('blue'),` :104 | PASS |
| D17 | The link opens the player's own seat on a second device | `it('opens the seat a player already holds on their second device, in the lobby and in a live game, and keeps the first device seated')` at api/src/games/games.controller.test.ts:140; `expect(seen.view.viewer).toStrictEqual({ kind: 'seat', seat: 1 });` :152. The screen at site/src/routes/GamePage.test.tsx:64 | PASS |
| D18 | One seat per account when a guest signs in | `it('keeps one seat per player when a guest signs in to a player already at the table')` at api/src/accounts/accounts.controller.test.ts:136; `expect(await listSeatPlayers(seated.code)).toEqual([owner.id, null]);` :147. It sends one request at a time, see E01 | PASS |
| D19 | The history shows a game once | `it('lists a game once for a player an older game seated twice, at their first seat')` at api/src/history/history.controller.test.ts:70; `.toStrictEqual([[table.code, 0]])` :75 | PASS |
| D20 | A tap shows the name and the sentence of a card | DevelopmentCardSheet.test.tsx:101; `expect(region.textContent).toBe(` :107, and cities/ProgressCardSheet.test.tsx:95; :100 | PASS |
| D21 | A card that cannot be played explains itself, says why and keeps Play disabled | `it.each(…)('explains %s without playing it, and says why it is refused')` at DevelopmentCardSheet.test.tsx:116; `expect(getButton(translate('development.play')).disabled).toBe(true);` :131, and ProgressCardSheet.test.tsx:109; `expect(canPlay()).toBe(false);` :119 | PASS |
| D22 | A choice of progress cards explains them the same way | `it.each(…)('explains the progress card tapped before the player confirms, for %s')` at DecisionSheets.test.tsx:126; `expect(region?.textContent).toBe(` :140 | PASS |
| D23 | Every sentence exists in both locales and states the numbers of the rules | site/src/i18n/card-help.test.ts:106 and :114; `expect(stated).toStrictEqual(NUMBERS_OF_THE_RULES[kind] ?? []);` :118 | PASS |
| D24 | Light for the robber and the pirate, brass for another tile | `it('lights the tiles the robber or the pirate may go to, and inlays brass in any other')` at board-marks.core.test.ts:40; `expect(readTileTreatment([MERCHANT])).toBe('brass');` :46 | PASS |
| D25 | Placing a road dims the rest of the board | `it('dims the board around the edges to pick, and tells a free edge from a taken one')` at board-marks.core.test.ts:99; `expect(marks.isDimmed).toBe(true);` :108 | PASS |
| D26 | A corner is a plain round with no number | `it('offers every settlement corner alike, with no score, and plays the one a tap lands near')` at Board.test.tsx:119; `expect(document.querySelectorAll('[data-corner-mark] text')).toHaveLength(0);` :125 | PASS |
| D27 | A road never paints over a building | `it('draws every road before any standing figure, so none paints over a building')` at Board.test.tsx:156; `expect(drawn.lastIndexOf(true)).toBeLessThan(drawn.indexOf(false));` :161 | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | `movePlayerRecords` (api/src/accounts/accounts.repository.ts:113-128) | Check-then-write | It reads `heldGames`, then runs `.set({ playerId: link.newUserId })`, with no hold on the game row. Two failing cases, both reproduced on a four-seat table against the local Postgres, by holding `friend_group_member` so that the sign-in stays open. (1) A guest seated on the laptop signs in to an account while that account joins the same table from the phone. (2) Two guests seated at one table sign in to one account at once. Both leave seats `[other, owner, owner]`, where the spec allows one seat per account. No concurrent test covers a sign-in | FAIL (blocking) |
| E02 | `claimJoiningSeat` → `didClaimSeat` (api/src/games/seat-claim.service.ts:65-88) | Check-then-write | `const isLobby = await didHoldLobby(executor, game.code);`, one conditional `UPDATE … WHERE status = 'lobby'` on the game row, taken before the seats are read, with `retryGameWrite` on a conflict. Concurrent test at games.controller.test.ts:115; `[0, 'Ada'], [1, 'Bob']` | PASS |
| E03 | `openOwnSeat` → `issueSeatToken` (seat-claim.service.ts:133-150) | Race with a player who leaves | Same hold of the game row at :143. Concurrent test at games.controller.test.ts:185; `expect(await countIssuedTokens(hosted.code)).toBe(0);` :199 | PASS |
| E04 | `releaseSeat` → `dropSeatTokens` (games.repository.ts:217-227) | Rows left behind | Seat and tokens go in one transaction, `await dropSeatTokens(executor, seat);`. Tests at games.controller.test.ts:172 and :185 | PASS |
| E05 | `startRematch` → `copySeatTokens` (rematch.service.ts:69-71) | Two rematches at once | The copy goes to a code this transaction created, and `if (!isClaimed) throw new RematchTakenError(…)` rolls it back when the other request won | PASS |
| E06 | Module-level state | Per-process state | The grep finds `listeners` and `heldInMemory` in site/src/lib/board/figure-images.store.ts:8-9, which live in one browser, and the constant set `DEBTS`. None in the API | PASS |

## Blocking findings

- A12, B03, E01 — one defect. An account can hold two seats of one game when a sign-in overlaps a join or another sign-in.
- A03, D07 — one defect. In a rush, the picks of an open decision sheet are lost each time another seat acts, and no test covers it.

## Non-blocking findings

None.

## Notes

- E01: an earlier run of the same probe on a two-seat table passed, because the table was full and refused the second seat. The two cases need a free seat or three seated players.
- Limit of B04: the changed source files were read, but the longest screens and molecules were read in one pass and not compared with their blueprint one by one.
- Does a connected player who ignores a decision raised by a 7 in a rush ever get settled? `pauseRush` drops every `turn-timer` deadline (domain/rush/rush-clock.core.ts:98), so only an absence takes that seat over. The spec speaks of "the delay a decision raised by a 7 has".
- Should each read without a token be a write? `fetchGame` now posts to `/seats/me` for every spectator, and `openOwnSeat` updates the game row while the table is in the lobby.
- Does the forced exchange sentence mislead? It speaks of each other player, while the card asks no more seats than the player has resources.
- An extra probe replayed 16 games between bots with the city expansion, 12 of them in rush. It found no refused record, no stuck decision, no negative hand and no card lost or created.

## Verdict: FAIL
