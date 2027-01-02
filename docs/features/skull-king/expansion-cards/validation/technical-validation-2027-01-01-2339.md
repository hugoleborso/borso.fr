# Technical validation — A table playing with the expansion counts its cards

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: [`../plan/plan.md`](../plan/plan.md)
- Branch: claude/focused-thompson-del30v (name read from its friction log; the brief gave only the SHA)
- Base: 58dec01fcf8205155ccf5836c61ff30b431e70f3
- Run at: 2027-01-01T23:43:11+00:00
- Round: 1
- Reviewed: 977b49c949e8a018df9de8acc5d606a76846d1a2
- Touched workspaces: @borso-app/skull-king

3 use cases routed to /visual-validation (the three bullets of *Result*: home, results and correction, scores); out of scope for this report. The screen walk was read, not run. *Out of scope* (pirate powers, two-player rules, single cards) has no code, as the spec asks. Paths are relative to `apps/skull-king/`.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | B1, Types | Creation takes the choice, missing reads false, no later write accepts it | api/src/games/games.service.ts:153, api/src/games/games.repository.ts:117 | `hasExpansion: input.hasExpansion ?? false`; the later write schemas are strict and do not name it | PASS |
| A02 | B2, B12 | The phone remembers the choice on the tap | site/src/components/organisms/HomeScreen.tsx:199, site/src/lib/roster.store.ts:30 | `saveHasExpansion(isOn);` and `deviceStorage.getItem(EXPANSION_KEY) === 'true'` | PASS |
| A03 | B3 | A rematch keeps the expansion | api/src/games/games.service.ts:303 | `hasExpansion: game.hasExpansion ?? false,` | PASS |
| A04 | B4, Rules | Points +5, -5, +30, +20, on a made bid only | domain/scoring.core.ts:30 | `expansionEight: 5, expansionSeven: -5, firstMateCaptured: 30, seaMonsterByDavyJones: 20` | PASS |
| A05 | Rules | Maximums 4, 4, 1, 3, and pirates from 6 to 7 | domain/scoring.core.ts:50 | `...BASE_MAXIMUM_COUNTS, pirateBySkullKing: 7, expansionEight: 4, expansionSeven: 4, firstMateCaptured: 1, seaMonsterByDavyJones: 3` | PASS |
| A06 | B5 | The API refuses what the game does not allow | api/src/games/game-write.core.ts:94 | `listBonusKinds(hasExpansion).includes(kind) && count <= selectMaximumBonusCount(kind, hasExpansion)` | PASS |
| A07 | B5 | Six cards without, ten with, after the loot | site/src/components/molecules/BonusStrip.tsx:44 | `{listBonusKinds(hasExpansion).map((kind) => {` | PASS |
| A08 | B6 | Up to one card each, 70 or 93 | api/src/games/games.schema.ts:129, site/src/lib/roster.core.ts:108 | `players.length <= selectMaximumPlayers(hasExpansion ?? false)` | PASS |
| A09 | B7 | `min(N, floor(deck / players))`, `hasExpansion` required | domain/round.core.ts:27 | `Math.min(roundNumber, Math.floor(selectDeckSize(hasExpansion) / playerCount))` | PASS |
| A10 | B9, Types | Null or missing reads as no expansion and no card, on both sides and in the account's games | api/src/games/game-view.core.ts:130, site/src/lib/game-view.core.ts:68, api/src/games/my-games.core.ts:55 | `return stored ?? false;`, `expansionEight: entry.expansionEight ?? NO_CARD`, `z.boolean().default(false)` | PASS |
| A11 | B10 | A bonus write carries only its kind | site/src/lib/bonus-count.core.ts:21, site/src/lib/game-edits.core.ts:40 | `return { bonuses: { [kind]: count }, seenBonuses: { [kind]: seen[kind] } };` | PASS |
| A12 | B11, D1 | A mismatch answers 409 `bonus-changed`, with both texts | api/src/games/game-write.core.ts:109, api/src/helpers/errors/game-error.types.ts:10 | `seenBonuses[kind] === stored[kind]) ? null : 'bonus-changed'`; fr.json:114 and en.json:114 hold the two sentences of the spec | PASS |
| A13 | D2, Types | `bonuses: null` needs every count seen and clears the kinds of that game only | api/src/games/game-write.core.ts:137 | `bonuses ?? Object.fromEntries(listBonusKinds(hasExpansion).map((kind) => [kind, 0]))` | PASS |
| A14 | B12 | Over the base deck, the players stay and `Jouer` is disabled | site/src/components/organisms/HomeScreen.tsx:204 | `disabled={!canStartGame(seated, hasExpansion) \|\| createGame.isPending}` | PASS |
| A15 | B12 | The phone remembers at least the whole last table | site/src/lib/roster.core.ts:71 | `.slice(0, Math.max(FEWEST_REGULARS_KEPT, table.length))` | PASS |
| A16 | D3 | From 32,000 bytes, a notice is sent and the phone reads again | api/src/realtime/broadcast-message.core.ts:28, site/src/lib/game-socket.hook.ts:43 | `if (countBytes(whole) < NOTICE_THRESHOLD_BYTES) return whole;` with the threshold at 32,768 - 768 | PASS |
| A17 | D4, D5 | A refusal stays until the next tap, after the sheet or the results close, and the game is read again | site/src/lib/queries/game.queries.ts:149-155, site/src/routes/RootPage.tsx:52 | `queryClient.setQueryData<Error \| null>(gameKeys.refusal(joinCode), failure);` then `invalidateQueries({ queryKey: key })` | PASS |
| A18 | D6 | The grid keeps the column width of eight and scrolls sideways | site/src/components/molecules/ScoreGrid.tsx:101 | `Math.min(players.length, COLUMNS_IN_VIEW)` and `sticky left-0` on the round cell (line 39) | PASS |
| A19 | D7, D8 | Abilities right of the bonuses in an expansion correction, refusal above the sheet | site/src/components/organisms/EntryCorrectionSheet.tsx:74, 138 | `notice={refusalCode === null ? null : <ErrorNote code={refusalCode} />}` and `'besideTwoRowsOfBonuses'` | PASS |
| A20 | Ranking, invite | Each is the one scrolling list above its footer | site/src/components/organisms/ScoresScreen.tsx:92, site/src/components/organisms/InviteScreen.tsx:57 | `<ScrollList isOrdered className="grid grid-cols-4 content-start …">` | PASS |
| A21 | Database changes | Five nullable columns, every insert writes them | api/src/database/migrations/0010_expansion_cards.sql:1-5 | `ALTER TABLE "game" ADD COLUMN "has_expansion" boolean;` and four `integer`, no constraint; inserts spread `NO_BONUS`, ten kinds | PASS |
| A22 | Types | Conflict retries stay at 7 as their own constant | api/src/games/games.service.ts:50 | `const CONFLICT_RETRIES = 7;` | PASS |
| A23 | Analytics | `game.has_expansion` on the wide event of a creation | api/src/games/games.service.ts:87 | `'game.has_expansion': game.hasExpansion ?? false,` | PASS |
| A24 | Result, badge | `−5`, then `2×−5` | site/src/lib/game-scores.core.ts:79-81 | `if (count === 1) return formatSignedPoints(pointsEach);` | PASS |
| A25 | Labels, Card images | Names in both locales, two pictures at 187 px, two drawn cards, source credited | site/src/i18n/fr.json:89, site/public/cards/, CREDITS.md:8 | `"expansionEight": "8 de l'extension capturé"`; the JPEGs are 187x260 and 188x263 | PASS |
| A26 | Screen walk | Home with the switch on, and the named screens at twelve players | test/screens/screen-walk.ts:146, 186, 220, 243, 305, 314 | `screen('home, expansion on', '/', {` … `game('ranking, running, twelve', …)` | PASS |
| A27 | Vocabulary, invariants | Both files gain the rules, each with its test | VOCABULARY.md, api/src/games/INVARIANTS.md:15-38 | Every `Held by` title added was found in the test file it names | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist, `06-data-fetching.md`: "a submit button disabled until the form is complete has a line beside it saying what is missing, as `FormGapsNote` does" | read in full | `disabled={!canStartGame(seated, hasExpansion) \|\| createGame.isPending}` at site/src/components/organisms/HomeScreen.tsx:204. With 71 players seated and the switch turned off, `Jouer` greys with no line saying the deck is too small. Introduced: this branch for the too-many case; the under-three case is pre-existing. Fix size: one file. Non-blocking because the spec asks only that it be disabled | FAIL (non-blocking) |
| B02 | Standards checklist, every other `reviewer` bullet | read in full, changed source files, `VOCABULARY.md` and both `INVARIANTS.md` | No other finding. No wide-event field names a person; no new dependency; the one new disable comment (game.queries.ts) gives a reason `receiveGame` confirms | PASS |
| B03 | Type assertions limited to `as const` and `as unknown`, no `any` | grep over the changed files | `any` appears only in test titles and comments; no other assertion found | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/skull-king, core | `scripts/pre-push-passed.sh 58dec01fcf8205155ccf5836c61ff30b431e70f3` printed `typecheck-skull-king knip architecture-externals oxlint tests-skull-king commitlint`, so the core run was skipped | 0 | PASS |
| C02 | @borso-app/skull-king, e2e | `pnpm --filter @borso-app/skull-king run test:e2e --changed 58dec01fcf8205155ccf5836c61ff30b431e70f3 --reporter=verbose`: 9 files, 100 tests, `games.controller.test.ts` among them | 0 | PASS |
| C03 | @borso-app/skull-king | Every `*.utils.ts` has a sibling `*.utils.test.ts` (`find`): none missing | 0 | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | B1: an expansion game stays one, whatever a later write asks | `keeps the expansion a game was created with, whatever a later write asks` at api/src/games/games.controller.test.ts:117; `toEqual([400, 400, 400, 400])` line 131, then the stored game reads true | PASS |
| D02 | B2: the phone remembers the last choice | `is off on a new phone and keeps the last tap with no game created` at site/src/components/organisms/HomeScreen.test.tsx:184; `expect(readSwitch()).toBe('true')` after a new mount | PASS |
| D03 | B3: a rematch keeps it | `starts a rematch with the expansion of the game it follows: %s` at games.controller.test.ts:625; `expect(rematch.hasExpansion).toBe(hasExpansion)` line 634, both values | PASS |
| D04 | B4: each kind adds its points on a made bid | `count $points for $kind on a made bid, and nothing on a missed one` at domain/scoring.core.test.ts:77; `toBe(40 + card.points)` | PASS |
| D05 | B4: nothing on a missed bid, the -5 included | same test; `isMissed: true, tricks: 1, bonuses }), 5)).toBe(-10)` | PASS |
| D06 | B5: six cards without, ten with | `shows six bonus cards, and the four of the expansion after them in a game that has it` at ScoringScreen.test.tsx:42; `expect(base).toHaveLength(6)` | PASS |
| D07 | B5: scores as before | `sums every bonus kind at its value` at scoring.core.test.ts:135, and the untouched `scoreEntry` cases from line 47 | PASS |
| D08 | B5: the API refuses the four kinds and a seventh pirate | `takes the four cards of the expansion and a seventh pirate only in a game that has it` at games.controller.test.ts:161; `toBe('value-out-of-range')` line 184, one request per kind | PASS |
| D09 | B6: three players or more | `refuses one player, too many players, …` at api/src/games/games.schema.test.ts:70 refuses two; `takes the choice of the expansion, …` line 82 accepts three | PASS |
| D10 | B6: 70 and 93 seated, one more refused | `seats one player per card of a deck of $deck, and refuses one more` at games.controller.test.ts:98; lines 110 and 112 | PASS |
| D11 | B6: the home screen stops adding there | `seats $most players and no more, hasExpansion $hasExpansion` at site/src/lib/roster.core.test.ts:207; `canSeatAnother(aTableOf(most), hasExpansion)).toBe(false)` | PASS |
| D12 | B7: cards dealt at each table size | `repeats the largest even deal of the expansion deck above nine players` at domain/round.core.test.ts:51; `6, 7, 7, 7, 7` for twelve, and lines 40 and 46 for eight and nine | PASS |
| D13 | B7: ten rounds are always played | `finishes the game after the last round, and refuses to finish it earlier` at games.controller.test.ts:350, four players. **structural:** for any size, `current.round === ROUND_COUNT` in `isClosingLastRound` (api/src/games/game-write.core.ts:255) reads no player count | PASS |
| D14 | B8: colours repeat from the ninth seat, the pirate mark differs | `gives the ninth seat the colour of the first and a pirate mark of its own` at domain/player-mark.core.test.ts:16; `toEqual({ icon: 'telescope', color: 'gold' })` | PASS |
| D15 | B9: a stored game reads without the expansion | `reads a game stored before the expansion as one without it` at games.controller.test.ts:137, the column set to NULL; counts at api/src/games/game-view.core.test.ts:127 | PASS |
| D16 | B10: two cards of one player at one instant both land | `keeps two cards of one player counted at the same instant, $first first` at games.controller.test.ts:776; `{ ...NO_BONUS, loot: 1, expansionEight: 1 }`, both orders | PASS |
| D17 | B10: a write carries only its kind | `writes only the card tapped, with the latest count this phone holds` at ScoringScreen.test.tsx:58; `{ bonuses: { loot: 1 }, seenBonuses: { loot: 0 } }` | PASS |
| D18 | B11: the second change of one card is refused | `refuses the second of two changes of one card at the same instant, $first first` at games.controller.test.ts:802; `'bonus-changed'` line 824 and the first count kept, both orders | PASS |
| D19 | B11: its author is told | `tells of a card refused after its sheet was closed, until the next score is opened` at ScoresScreen.test.tsx:108; `'Un autre téléphone a changé cette carte.'` | PASS |
| D20 | B11: French and English text | `carry exactly the same keys` at site/src/i18n/i18n-parity.test.ts:15, with the French sentence required for each code | PASS |
| D21 | B12: remembered on the tap, no game created | as D02 | PASS |
| D22 | B12: 71 players kept, `Jouer` disabled | `keeps every player seated over the base deck, and stops Jouer and the naming` at HomeScreen.test.tsx:212; `toHaveLength(71)` line 222 and `matches(':disabled')).toBe(true)` | PASS |
| D23 | B12: the API refuses that game | as D10, the case of 71 without the expansion | PASS |
| D24 | B12: the whole last table is remembered | `keeps the whole last table when it seats more than sixteen` at roster.core.test.ts:139; `toEqual(table)` | PASS |
| D25 | D1, D2: a card, or a clear, without a count seen is refused | `refuses a card written without the count its author saw` at games.controller.test.ts:192; `toEqual([400, 400])` | PASS |
| D26 | D3: the notice from 32,000 bytes | `sends the whole view one byte under the limit` and `sends the notice of the change from the limit on` at api/src/realtime/broadcast-message.core.test.ts:40, 46; end to end at games.controller.test.ts:945 | PASS |
| D27 | D3: the phone reads the game again | `reads the game again once on the notice of a change, then shows the new count` in site/src/lib/game-socket.hook.test.tsx; `toHaveBeenCalledTimes(2)` and `'1'` | PASS |
| D28 | D4: a refusal survives a later accepted tap | `keeps the refusal of a tap behind a later accepted one, until the next tap` at site/src/lib/queries/game.queries.test.tsx:62; `'2 loot, bonus-changed'` | PASS |
| D29 | D5: a refusal landing after the round was closed shows | `says on the scores that a card tapped just before the round was closed is refused` at site/src/routes/RootPage.test.tsx:166 | PASS |
| D30 | D6: the grid scrolls sideways at the width of eight | `scrolls the grid sideways above eight players, at the column width of eight` at ScoresScreen.test.tsx:90 | PASS |
| D31 | D7, D8: abilities beside the bonuses, refusal above the sheet | `opens an ability beside two rows of bonuses, and tells of a refusal above the sheet` at site/src/small-window.test.tsx:299 | PASS |
| D32 | D9: the other maximums stay | `have the maximum of their pack, and add a seventh pirate` at scoring.core.test.ts:96; `3, 1, 2, 7, 1, 2, 4, 4, 1, 3` | PASS |
| D33 | Analytics | `says on the wide event of a creation whether the game has the expansion: %s` at games.controller.test.ts:145 | PASS |
| D34 | Result: the badge of the 7 | `shows the points a card costs with a minus sign` at site/src/lib/game-scores.core.test.ts:249 | PASS |

`D1` to `D9` in the second column are the rows of *Decided after the go*, in order.

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | `writeEntry` → `upsertRoundEntry` (api/src/games/games.service.ts:185) | Check-then-write: the count seen against the count stored | Every write first runs `bumpGameRevision`, one `UPDATE game … RETURNING` in the same transaction (`takeGameTurn`), before it reads the entries. Two writers of one game therefore conflict on that row: the second waits under Postgres, or aborts and runs again whole under DSQL, and reads the first one's count. Concurrent test, both writers proven waiting on the row, at games.controller.test.ts:802: one 200, one 409, the first count stored | PASS |
| E02 | `writeEntry`, two kinds of one entry | Lost update | `onConflictDoUpdate` on the primary key sets only the kinds sent (`set: { ...changes, updatedAt: now }`, games.repository.ts:147); concurrent test at games.controller.test.ts:776 | PASS |
| E03 | `createGame` → `insertGameUnlessCodeTaken` (games.repository.ts:97) | Check-then-write | The code is claimed by `onConflictDoNothing` on `join_code_claim`; concurrent test `gives a join code to one of two games claiming it at once`. The player limit reads the request alone | PASS |
| E04 | `startRematch` → `seatRematch` (games.service.ts:285) | Check-then-write on `rematchJoinCode` | Same game row update as E01; `starts one rematch however many phones ask at the same instant` counts 2 games and 8 players | PASS |
| E05 | Per-process state | Module-level state | The grep for module-level `let`, `Map` and `Set` in the changed API files printed nothing | PASS |

## Blocking findings

None.

## Non-blocking findings

- B01 — `Jouer` greys with no reason shown when the switch is turned off with more than 70 players seated.

## Notes

- E01 and E04 are not held by a key or a conditional `UPDATE … WHERE`, the two forms the rule names. They are held by a write every writer makes to the same row before reading. No failing case was found, so they pass.
- `site/src/lib/game-socket.hook.ts` carries `@FollowsBlueprint hook-socket-feeding-the-query-cache` and no longer has the closed check in `open`, which the blueprint's description names. Its cleanup cancels the timer instead, and `opens no socket when the screen goes away while it waits to reconnect` holds the behaviour. Should the blueprint in `apps/banana-rush` take the same form?
- Two phones changing one player's bid or tricks still resolve to the last write in silence. The plan names it as predating this branch, and the spec covers bonuses only. Does the repository's concurrency invariant need its own change for those fields?

## Verdict: PASS
