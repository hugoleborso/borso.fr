# Technical validation — Friends play Archipel, an original island-settling board game, on their phones

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: [`../plan/plan.md`](../plan/plan.md)
- Branch: claude/festive-knuth-c5cowa
- Base: 79787f3225027f5ef5930e802a961cc2e7009210
- Run at: 2026-12-22T03:41:07+00:00
- Round: 1
- Reviewed: d8fae11dba5eae81108e28bc448d5db8122776f9
- Touched workspaces: `@borso-app/archipel`

The diff is one commit, "deal and play every progress card of the cities expansion". Category A holds the spec claims this diff reaches. The other decisions (accounts, groups, replay, sea, layout, icons, SES, CDK) have no file in the diff, so they get no row here. The spec gives progress cards two half-sentences ("progress cards" in *Expansions*, and "progress cards replace the development cards"), so the 23 effects are checked against the spec's general rules and against the rules the branch itself writes in `INVARIANTS.md`.

7 use cases routed to /visual-validation; out of scope for this report. They are the share sheet, the end screen, the translated refusal, the e-mail notice, the progress card sheets at 375 px, the board aim of a progress card, and the pressed state of the dice picker.

Paths below are under `apps/archipel/` unless they start elsewhere. The probes ran outside the committed tree or were removed before this report.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Result, Expansions | The city expansion has progress cards, all of them dealt | domain/cities/cities-setup.core.ts:12-44 | `'forced-exchange': 2, 'take-from-leader': 2, 'place-merchant': 6, …`; every kind of `PROGRESS_CARDS` has a count | PASS |
| A02 | Q.O.D. mockup choices | "in the city-development expansion progress cards replace the development cards" | domain/cities/INVARIANTS.md, last rule of *Progress card* | "Progress cards replace the development cards, whose deck starts empty", held by `cities-setup.core.test.ts`, unchanged by the diff | PASS |
| A03 | Q.O.D. default dice, Room options | "Random by default, balanced as a room option", playable with every expansion | domain/cities/cities-roll.core.ts:58, domain/rules/dice.core.ts:18, api/src/play/outcome-draw.core.ts:55 | Failing case: a cities game with `dice: 'balanced'`, the pair 5-3 already drawn from the deck, seat 0 before its roll. `play-progress-card {choose-dice, [5,3]}` is accepted. `roll` then throws `IllegalStateError: The balanced dice deck holds no 5-3`. Probed through `applyEntry`: the second `roll` throws the same, and `roll` is the only legal action left. `chosenDice` is cleared only by a roll that succeeds, so the game can never move again. Rush calls the same `applyCitiesRoll`, read and not probed | FAIL (blocking) |
| A04 | Result, Rush | "The game pauses only on a 7." | domain/cities/progress-effect.core.ts:20, domain/rush/rush-handlers.core.ts:37-57 | Failing case: a live rush with the city expansion, 20 s left on the clock. Seat 0 plays `sabotage`. The probe reads `phase: 'rush-paused'`, `reason: 'defender'`, `remainingMilliseconds: 20000`, and seat 2 has 0 legal actions until seat 1 discards. The branch adds nine outcomes that pause this way. Only `sabotage` was probed, the others raise their decision through the same phase change: `forced-exchange`, `take-from-leader`, `desert-defender`, `displace-defender`, `sabotage`, `spy`, `collect-gifts`, plus the deserter placement and the barbarian reward that follow. The base already pauses for a knight and a defender move, against the same sentence | FAIL (blocking) |
| A05 | Q.O.D. "Every other name in the game" | "take the usual names everywhere, invent none" | site/src/i18n/fr/cities.json:17,22,26 and en/cities.json:17,22,26 | The branch replaces the usual names by its own: « Marchand » → « Comptoir », « Déserteur » → « Défenseur qui change de camp », « Espion » → « Regard sur les cartes progrès ». The commit message does not mention it, and `VOCABULARY.md` still says "Merchant". No behaviour breaks | FAIL (non-blocking) |
| A06 | Edge cases, Error cases | "An illegal action is refused by the server with a typed reason" | domain/cities/progress-card.core.ts:154-159 | `if (turnRefusal !== null) return refusePlay(turnRefusal); … if (held === 0) return refusePlay('card-not-playable');`. A03 is the one path found that throws instead | PASS |
| A07 | Architectural choices | "A game is a seeded action log reduced by pure rules" and the server draws every card | api/src/play/outcome-draw.core.ts:77-88 | `const card = pickWeighted(PROGRESS_CARDS[track], requireCities(state).progressDecks[track], pick); return { progressCards: [{ seat: actor.seat, card }] };`. The reducer rejects a record that draws another card (progress-answers.core.ts, `drawReward`) | PASS |
| A08 | Types, `SeatView` | "GameState with other seats' hands and the decks hidden" | domain/views/seat-view.core.ts:57-71, domain/views/record-view.core.ts:29-43 | `case 'take-cards': return { kind: 'hand', seat: decision.from, … }` reaches only the deciding seat, and `case 'give-cards': case 'take-cards': return { ...action, cards: {} };` hides the content in every other seat's log | PASS |
| A09 | Result, Bots | "They see what a human sees … and play every mode and expansion" | api/src/bots/bot-policy.core.ts:82-90, api/src/bots/rebuilt-state.core.ts:129 | `const options = view.legalActions.filter((action) => action.type === decision.kind);` answers every new decision from the seat's own view, and `ownHand: projectOwnHand(state, seat)` gives a bot the same peek as a human | PASS |
| A10 | Result, Classic | "10 points to win, configurable"; points of the expansion count | domain/cities/city-points.core.ts:38 | `const merchant = state.cities.merchant?.seat === seat ? MERCHANT_POINTS : 0;` feeds `countPublicVictoryPoints` | PASS |
| A11 | Q.O.D. trade by tapping | "Each hand card shows the best rate its owner has for it" | domain/rules/trade-rate.core.ts:70-73 | `const rateOf = (card, rate) => cheap.has(card) ? CHEAP_TRADE_RATE : rate;`, the function the hand cards already read | PASS |
| A12 | Files to change, `apps/archipel/domain/` | board, rules reducer, expansions, bots, views (pure) | domain/cities/progress-{answers,effect,politics,science,trade}.core.ts | five new pure modules, no import of React, Hono, Drizzle or the AWS SDKs | PASS |
| A13 | Files to change, `apps/archipel/api/` | games, seats, realtime | api/src/play/{outcome-draw,record-draft}.core.ts, play.schema.ts | `outcome: drawOutcome(state, entry, context.pick, actor)` | PASS |
| A14 | Files to change, `apps/archipel/site/` | PWA | site/src/components/organisms/{ChoiceSheet,DecisionSheets}.tsx, cities/ProgressCardSheet.tsx | `<ChoiceSheet … options={choice.options} … onChoose={onSend} />` | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the 91 changed `.ts` and `.tsx` files | exit 0, no output | PASS |
| B02 | Assertions limited to `as const` and `as unknown`, no `any` | `grep -nP '\bany\b'` and a grep for other `as` forms on the same files | only test titles and prose match | PASS |
| B03 | Standards checklist: "a rule in an `INVARIANTS.md` [is] still true" (01-naming) | read in full, probed | "Every progress card can be played. A play that would change nothing is refused, so no seat is offered it." at domain/cities/INVARIANTS.md:92. False for six cards. Each of these was accepted, and spends the card for nothing: `resource-levy ore` and `commodity-levy coin` when nobody holds one (the levy is offered for all 5 resources at a table with empty hands), `free-roads` with no road piece left, `activate-all-defenders` with no defender or all active, `swap-number-tokens` on two tiles with the same number (tiles 6 and 30, both 10), `place-merchant` on the tile it already holds. Code: `describeEffect(null, …)` at progress-card.core.ts:89, 112, 114, 131, `refuseSwap` at progress-science.core.ts:36, `isMerchantSpot` at progress-trade.core.ts. An Amateur bot values any card play at `PROGRESS_CARD_PLAY_VALUE = 2.0`, so it takes such a play. The commit message makes the same claim. Introduced: this branch; Fix size: one file per card family | FAIL (blocking) |
| B04 | Standards checklist: "each test named under a rule asserts that rule" (01-naming) | read in full | "No seat is offered a reward when every deck is empty or nobody defends" at domain/cities/INVARIANTS.md:110 names `rewards no one when every seat ties with no defense…` (barbarian.core.test.ts:72), which never empties a deck. The nearest case, one card left for two seats, is in the test above it. Introduced: this branch; Fix size: one line | FAIL (non-blocking) |
| B05 | Standards checklist, every other `reviewer` bullet | the changed source files, `VOCABULARY.md` and the four changed `INVARIANTS.md` read against each | no other finding | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/archipel | `pnpm --filter @borso-app/archipel exec vitest run --project core --changed 79787f3225027f5ef5930e802a961cc2e7009210 --coverage --reporter=verbose` | 0. 157 files, 1489 tests, 100% coverage on every gated file. It ran every new test file, `progress-{answers,card,effect,politics,science,trade}.core.test.ts` and `progress-{decision,log,picks,reach}.core.test.ts` included | PASS |
| C02 | @borso-app/archipel | `pnpm --filter @borso-app/archipel run test:e2e --changed 79787f3225027f5ef5930e802a961cc2e7009210 --reporter=verbose` | 0. 11 files, 121 tests, `play.controller.test.ts` and `play.service.test.ts` included | PASS |
| C03 | @borso-app/archipel | `scripts/mutate-changed.sh 79787f3225027f5ef5930e802a961cc2e7009210 apps/archipel` | 0. "every mutation run passed (10 graded, 10 run here, 0 skipped as already passed)" | PASS |
| C04 | @borso-app/archipel | every `*.utils.ts` has a sibling `*.utils.test.ts` | none missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | Happy 1: the host creates a classic game with defaults | `it('hosts a game at seat 0 in red…')` at api/src/games/games.controller.test.ts:35; `expect(hosted.status).toBe('lobby');` | PASS |
| D02 | Happy 1: adds one bot | `it('seats bots by level on open seats…')` at games.controller.test.ts:339; `expect(hosted.table[1]).toStrictEqual({` | PASS |
| D03 | Happy 2: guests type a nickname and land in the lobby | `it('seats a joining player at the next open seat in a free colour')` at games.controller.test.ts:58; `expect(joined.view.viewer).toStrictEqual({ kind: 'seat', seat: 1 });` | PASS |
| D04 | Happy 3: the host starts | `it('starts the game for the host only…')` at api/src/play/play.controller.test.ts:156; `expect(started.status).toBe('live');` | PASS |
| D05 | Happy 3: two settlements and two roads in snake order | `it('goes round from the first seat and back in reverse')` at domain/rules/setup.core.test.ts:48; `expect(listSnakeOrder(4, 1)).toEqual([1, 2, 3, 0, 0, 3, 2, 1]);`, and :118 `expect(done.buildings).toHaveLength(8);` | PASS |
| D06 | Happy 4: a player rolls | `it('records the dice and produces for every seat')` at domain/rules/roll.core.test.ts:22 | PASS |
| D07 | Happy 4: plays a card, each of the 23 progress cards in a cities game | `it('offers every progress card that would change something, and the chosen dice before the roll')` at domain/cities/cities-candidates.core.test.ts:105; `expect([...new Set(plays)].toSorted()).toEqual(playable.toSorted());`. Each effect has its own test in progress-card, -science, -trade and -politics | PASS |
| D08 | Happy 4: plays the chosen dice card, then rolls, with random dice | `it('fixes the dice of the coming roll before the roll, and refuses a second pair')` at domain/cities/progress-science.core.test.ts:38; `expect([rolled.diceHistory.at(-1)?.dice, rolled.cities?.chosenDice]).toEqual([[5, 3], null]);` | PASS |
| D09 | Happy 4: the same with balanced dice, a room option | (none found). No test sets `balancedDice` and `chosenDice` together, and no whole-game bot test pairs `cities` with `dice: 'balanced'`. This is A03 | FAIL (blocking) |
| D10 | Happy 4: a card that asks other seats waits for them, then the turn goes on | `it('waits on the decisions a card raises, and resumes the turn once the last is answered')` at domain/cities/progress-effect.core.test.ts:19; `expect(resumeAfterDecisions({ ...raised, pending: [] }).phase).toBe('main');` | PASS |
| D11 | Happy 4: ends the turn, and cheap trades end with it | `it('trades the chosen card two for one until the turn ends')` at domain/cities/progress-trade.core.test.ts:87; `expect(ended.cities?.seats[0]?.cheapTradeCard).toBeNull();` | PASS |
| D12 | Happy 5: a trade is offered and answered | `it('records the answer of a recipient, replacing an earlier one')` at domain/rules/trade.core.test.ts:241; `expect(accepted.trades[0]?.answers).toEqual([{ seat: 1, answer: { kind: 'accept' } }]);` | PASS |
| D13 | Happy 5: the proposer picks one acceptance | `it('swaps the offered cards with a partner who accepted and closes the offer')` at trade.core.test.ts:297 | PASS |
| D14 | Happy 6: a 7 makes players above the limit discard | `it('on a seven asks every seat over seven cards to discard half first')` at roll.core.test.ts:66; `expect(rolled.pending).toEqual([{ kind: 'discard', seat: 1, count: 4, cause: 'seven' }]);` | PASS |
| D15 | Happy 6: then the roller moves the blocker and steals | `it('waits for every seat over the limit, in any order, then for the blocker')` at domain/rules/blocker.core.test.ts:48; `expect(both.pending).toEqual([{ kind: 'move-blocker', seat: 0, blockers: ['blocker'] }]);`, and :196 for the steal. The sabotage discard keeps the blocker: progress-politics.core.test.ts:109 | PASS |
| D16 | Happy 7: a player reaches the target on their turn | `it('ends the game when the seat whose turn it is reaches the target, hidden cards included')` at domain/rules/victory.core.test.ts:38 | PASS |
| D17 | Happy 7: stats of the finished game | `it('computes the statistics of a finished game from its log')` at api/src/history/history.controller.test.ts:126; `expect(answer.code).toBe(finished.code);` | PASS |
| D18 | Happy 8: rematch keeps seats and settings | `it('opens one rematch of a finished game for the host, with the same seats and settings')` at games.controller.test.ts:424 | PASS |
| D19 | Happy 9: a finished game opens from history and replays | `it('replays a finished game at any revision it asks for')` at play.controller.test.ts:274; `expect(whole.replay.records).toHaveLength(1 + SETUP_ACTIONS_FOR_TWO_SEATS);` | PASS |
| D20 | Rush: every player acts at any time | `it('lets every seat build between two rolls, with no turn to wait for')` at domain/rush/rush-handlers.core.test.ts:67. A progress card that waits on a seat stops this, see A04 | PASS |
| D21 | Rush: dice roll at the deadline | `it('pays every seat at once, opens the next interval and sets the next roll')` at domain/rush/rush-clock.core.test.ts:102 | PASS |
| D22 | Rush: or sooner when every active seat is done | `it('brings the roll to now once every human seat voted, bots and taken over seats aside')` at domain/rush/rush-vote.core.test.ts:19 | PASS |
| D23 | Rush: step 7 applies at any moment | `it('crowns any seat at the target, hidden cards included, outside any turn')` at domain/rush/rush-victory.core.test.ts:13 | PASS |
| D24 | Edge: an Amateur bot plays a locked phone's seat, then hands it back | `it('lets an Amateur play an absent seat after the grace delay and gives it back on the tap after return')` at api/src/realtime/socket.service.test.ts:249 | PASS |
| D25 | Edge: every human disconnected freezes the game | `it('freezes a game nobody seated wakes…')` at play.controller.test.ts:314; `expect(watched.view.revision).toBe(1);` | PASS |
| D26 | Edge: two rush players build on one spot, the loser keeps its resources | `it('gives a contested corner to the first record and refuses the second, cards kept')` at rush-handlers.core.test.ts:89; `expect(won.seats[1]?.hand).toEqual(SETTLEMENT_COST);` | PASS |
| D27 | Edge: two actions on one revision | `it('applies one of two actions sent at the same revision and refuses the other')` at play.controller.test.ts:230; `expect(refused.view.revision).toBe(view.view.revision + 1);` | PASS |
| D28 | Edge: the link of a full game opens as a spectator | `it('lets a late arrival watch as a spectator once every seat is taken')` at games.controller.test.ts:69; `expect(late.seatToken).toBeNull();` | PASS |
| D29 | Edge: the link of a started game opens as a spectator | `it('lets a guest opening the link of a started game watch as a spectator')` at games.controller.test.ts:99; `expect(late.view.viewer).toStrictEqual({ kind: 'spectator' });` | PASS |
| D30 | Edge: history follows a new account | `it('moves the guest seats to the new account…')` at api/src/accounts/accounts.controller.test.ts:165; `expect(await listSeatPlayers(seated.code)).toEqual([signedUp.player.id]);` | PASS |
| D31 | Edge: group memberships follow | `it('moves the seats and groups of a second guest onto the passkey owner…')` at accounts.controller.test.ts:115; `expect(await listGroupMembers('group-1')).toEqual([owner.id]);` | PASS |
| D32 | Edge: a bot answers a trade | `it('has a bot answer a trade offered to it')` at play.controller.test.ts:458 | PASS |
| D33 | Edge: and never lets the partner win | `it('refuses at every level an offer from a seat two points from the target…')` at api/src/bots/bot-policy.core.test.ts:128; `expect(decideBotAction(viewOf(nearWinner, 0), profile, SAME_DRAW)).toEqual(refuse);` | PASS |
| D34 | Edge: 5 and 6 players use a larger map | `it('moves five and six seats to the large map')` at domain/board/map-recipe.core.test.ts:28; `expect(selectMapSize(5)).toBe('large');` | PASS |
| D35 | Edge: and a build window between turns | `it('opens a build window for every other seat at a table of five or more')` at domain/rules/turn-flow.core.test.ts:64 | PASS |
| D36 | Edge: the host leaves | `it('frees the seat of a host who leaves the lobby and hands the host to the oldest remaining human')` at games.controller.test.ts:182; `expect(seen.hostSeat).toBe(1);` | PASS |
| D37 | Error: an illegal action is refused with a typed reason | `it('answers a refused action with its typed refusal and the current view, never a 500')` at play.controller.test.ts:201; `expect(response.status).toBe(409);` | PASS |
| D38 | Error: the WebSocket drops, the client reconnects and refetches | `it('reopens a dropped socket and refetches the game')` at site/src/lib/live-game.hook.test.tsx:305; `expect(FakeSocket.opened).toHaveLength(2);` | PASS |
| D39 | Error: an account e-mail cannot be sent, the player stays a guest | `it('keeps the player a guest with their seats when the sign-up e-mail cannot be sent, and says so')` at accounts.controller.test.ts:188; `expect(signedUp.emailDelivery).toBe('refused');` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | Database writes | Does the diff add or touch one? | `git diff 79787f3…HEAD --name-only -- '*.service.ts' '*.repository.ts' '*.controller.ts' '*.sql'` prints nothing. Every new action goes through the existing revision claim, whose concurrent test ran in C02: `it('applies one of two actions sent at the same revision and refuses the other')` at api/src/play/play.controller.test.ts:230 | PASS |
| E02 | Module-level state | `grep -nE '^(let\|const) [a-zA-Z]+ = new (Map\|Set)\|^let '` over the changed files | no match. The typed sets `UNSWAPPABLE_TOKENS` and `BOARD_DECISIONS` are constants nothing writes to | PASS |

## Blocking findings

- A03 — with balanced dice, choosing a pair the deck no longer holds makes every later roll throw, so the game is stuck for good.
- A04 — in a rush, nine progress card outcomes pause the whole table, where the spec says the game pauses only on a 7.
- B03 — six cards can be played for no effect and are lost, against the rule the branch writes in `domain/cities/INVARIANTS.md`.
- D09 — no test plays the chosen dice card with balanced dice.

## Non-blocking findings

- A05 — three card names moved away from the usual names the operator asked for (« Comptoir », « Défenseur qui change de camp », « Regard sur les cartes progrès »).
- B04 — the test cited for "no reward when every deck is empty" never empties the decks.

## Notes

- A04 is a rule the base already bends for a knight and a defender move, and `domain/rush/INVARIANTS.md` records the knight. Should the spec say "pauses while a seat owes a decision", or should these cards not pause a rush? That is the operator's call.
- A05 sits beside an older row of the same table, "own art, card names and maps". The later row says only the app's name and the two expansion labels differ from the published game, so the later row was applied. Several base labels, such as « Prélèvement de ressource », are not usual names either.
- The merchant's tile is in the view (`cities.merchant`), and the icon `marker.merchant` exists at site/src/components/atoms/game-icons.core.ts:245, but no file under `site/src` reads either. How does a player see which tile holds the merchant, or why a seat has one more point? For `/visual-validation`.
- `forced-exchange` played with no resource in hand takes a commodity from each seat and gives nothing back (progress-answers.core.test.ts:62-69 asserts it). Is a one-way exchange intended?
- `resource-levy` takes one card per seat, and `blocker-sweep` steals nothing. Both predate the branch. The spec does not say what either card does. Are these the intended strengths?
- `describeIntrigue` and `refuseIntrigue` (progress-politics.core.ts) name the card `displace-defender` by another word that `VOCABULARY.md` does not hold.
- The spec is incomplete on progress cards: the 23 effects, the reward on a barbarian tie and the merchant are described only in the code and its invariants.

## Verdict: FAIL
