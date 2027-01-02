# Plan — A table playing with the expansion counts its cards

> Early quality check. Pair with [`../spec/spec.md`](../spec/spec.md). When a defect lands and a Dantotsu traces back here, the chain is visible: the plan either named the risk and we missed mitigating it, didn't name the risk at all (planning gap), or named it correctly and the defect comes from elsewhere.

Paths are relative to `apps/skull-king/`. `B1` to `B12` are the spec's *Behaviours*.
`D1` to `D6` are the rows this plan added under the spec's *Decided after the go*, in order.

## Slices

Each slice typechecks alone and carries its own tests. Between slices 2 and 4 the
branch's site cannot write a bonus, because the API already asks for the count seen.

1. **Ten bonus kinds, two deck sizes and the five columns.** Domain rules, migration, game view, labels, card pictures. No game has the expansion yet.
2. **The API creates, checks and protects an expansion game.** Creation, rematch, player limit, refusals, the count seen, wide event.
3. **A game too large for one socket frame reaches every phone.** Short notice and refetch.
4. **The site writes one bonus at a time and shows a refusal.** Edit shape, count seen, last refusal, badge.
5. **The home switch, its memory and the seats it allows.**
6. **Ranking, invite and round grid above eight players, and the screen walk.**

## How each spec decision becomes code

| Spec ref | Decision | Where it lands | Self-check |
|---|---|---|---|
| B7, Rules | The deck is 70 or 93 cards | Slice 1. `domain/round.core.ts`: `selectDeckSize(hasExpansion)` and `selectCardCount(roundNumber, playerCount, hasExpansion)`, the third parameter required. Callers: `game-view.core.ts`, `game-write.core.ts` and `my-games.core.ts` in `api/src/games/`, `ScoringScreen.tsx`, `BiddingScreen.tsx`, `site/src/lib/game-edits.core.ts`, and the two fixtures `screen-stage.test-utils.tsx` and `table.fixture.ts` | `round.core.test.ts`: round 10 deals 8 at eight players without, 10 at eight and nine with, 9 at ten, 7 at twelve |
| B4, Rules | Four kinds, their points and maximums | Slice 1. `domain/scoring.core.ts`: `BONUS_KINDS`, `BONUS_POINTS` and `NO_BONUS` hold ten kinds. `listBonusKinds(hasExpansion)` gives six or ten, in the spec's order. `selectMaximumBonusCount(kind, hasExpansion)` replaces the exported `MAXIMUM_BONUS_COUNT` and gives pirates 6 or 7 | `scoring.core.test.ts`: each kind on a made bid, each on a missed bid, the -5 included. `grep -rn MAXIMUM_BONUS_COUNT api site test` prints nothing (15 lines on the base) |
| Database changes | Five nullable columns | Slice 1. `api/src/games/games.schema.ts`, then `pnpm --filter @borso-app/skull-king run db:generate` writes `0010_*.sql`, its snapshot and the journal. Generated files carry no blueprint | The SQL holds the five `ADD COLUMN` of the spec, without `NOT NULL` or `DEFAULT` |
| B9 | A stored game reads as one without the expansion | Slice 1. `game-view.core.ts`: `hasExpansion: game.hasExpansion ?? false`, and `readBonuses` turns each null count into 0. `site/src/lib/game-view.core.ts` gives `hasExpansion` the default false and each new count the default 0 | `game-view.core.test.ts` on both sides with null and missing values, and a broadcast holding the new fields |
| Labels, Card images | Names and pictures of the four cards | Slice 1. `fr.json`, `en.json`, `translation-keys.core.ts`, `card-faces.core.ts`. In `site/public/cards/`: `first-mate-con.jpg`, `davy-jones.jpg`, and `expansion-eight.svg`, `expansion-seven.svg` with the digit drawn as a path, green and red. `CREDITS.md` names the rulebook. Extraction is gate 2 | `sw-cache.utils.test.ts` compares the folder with the precache list. `card-faces.core.test.ts` counts distinct pictures |
| B5, screen | A game shows its own kinds | Slice 1. `BonusStrip.tsx` takes `hasExpansion` and maps `listBonusKinds`. `bonus-count.core.ts` takes it for the maximum. `ScoringScreen.tsx`, `ResultCard.tsx` and `EntryCorrectionSheet.tsx` pass it | `small-window.test.tsx` still finds six cards on one line without the expansion. `grep -rn BONUS_KINDS site/src --include=*.tsx` prints nothing |
| B1 | The choice is made at creation and never changes | Slice 2. `createGameSchema` takes `hasExpansion` optional. `GameToCreate`, `insertGameUnlessCodeTaken` and `insertGameWithFreeCode` store it. No other route accepts it | `games.controller.test.ts`: created with, read with. The phase, round and player routes given `hasExpansion` leave it as it was |
| B3 | A rematch keeps it | Slice 2. `seatRematch` in `games.service.ts` copies `hasExpansion` | `games.controller.test.ts`, both values |
| B6, B12 | One card each at least | Slice 2. `selectMaximumPlayers(hasExpansion)` in `round.core.ts` is the deck size and replaces `MAXIMUM_PLAYERS`. `createGameSchema` refuses more, as `value-out-of-range` | `games.controller.test.ts`: 70 and 93 accepted, 71 without and 94 with refused. This replaces « refuses a table of one, or of nine ». `grep -rn MAXIMUM_PLAYERS api site domain test` prints nothing (15 lines on the base) |
| Types, retries | Conflict retries stay at 7 | Slice 2. `CONFLICT_RETRIES = 7` in `games.service.ts` | The existing test that lands a write the database aborted 7 times, its number written in the test |
| B5, API | A kind or a count the game does not allow is refused | Slice 2. `bonusesSchema` accepts ten kinds and seven pirates. `refuseEntryWrite` checks `listBonusKinds` and `selectMaximumBonusCount` of the game | `game-write.core.test.ts` and `games.controller.test.ts`: each of the four kinds and a seventh pirate refused without, accepted with |
| B10, B11, D1, D2 | A bonus write carries its kind and the count its author saw | Slice 2. `writeEntrySchema` gains `seenBonuses`, a strict partial record. `refuseEntryWrite` compares it with the stored entry, an absent entry or a null count reading 0. It runs inside the `writeGame` transaction, after the revision bump that serialises the writers. New code `bonus-changed` in `game-error.core.ts`, 409 in `game-error.types.ts`, labels in both locales | `games.controller.test.ts` with `runWritersWhileHeld`: two kinds both land, one kind refuses the second, in both orders. A kind with no count seen is refused |
| Changes, `bonuses: null` | Clears only the kinds of that game | Slice 2. `selectBonusChanges` in `game-write.core.ts` | `game-write.core.test.ts`: the four new kinds absent from the change without the expansion |
| Analytics | `game.has_expansion` on the wide event | Slice 2. `describeGame` in `games.service.ts`, so creation and every write carry it | `games.controller.test.ts` reads the event of a creation, both values |
| Changes, rules written down | Vocabulary and invariants | Slice 2. `VOCABULARY.md` (expansion, count seen, the four kinds). `api/src/games/INVARIANTS.md` (B1, B3, B5, B10, B11, each with its test) | Each `Held by` names a test title that exists |
| D3 | A view over one frame is announced, not sent | Slice 3. New `api/src/realtime/broadcast-message.core.ts` (blueprint `core-decision`) and its test (`test-pure-unit`): `selectBroadcastMessage(game)` gives the view, or `{ kind: 'game-changed', joinCode, revision }` from 32,000 bytes in UTF-8. `broadcast.service.ts` calls it. `realtime/INVARIANTS.md`: every write pushes the game or the notice of its change | Unit test on both sides of the limit, with accented names. `games.controller.test.ts`: a write in a 40-player game answers 200 and posts the notice |
| D3, phone | The phone refetches on a notice | Slice 3. `site/src/lib/game-view.core.ts` parses the notice. `game-socket.hook.ts` invalidates `gameKeys.detail(joinCode)` when the notice's revision is above the cached one. New `game-socket.hook.test.tsx` (`test-query-hook`) | The test sends a notice and sees one GET, then the new count. A notice of a known revision sends none |
| B10, site | The site sends one kind | Slice 4. `addBonus` and `removeBonus` in `bonus-count.core.ts` return `{ bonuses, seenBonuses }` for one kind. `EntryEdit.bonuses` becomes partial, and `editEntry` merges it over the entry it is laid on. Callers: `ScoringScreen.tsx`, `EntryCorrectionSheet.tsx`, through `useReadLatestEntry` | `bonus-count.core.test.ts` and `game-edits.core.test.ts`: another phone's kind survives a pending edit |
| B11, D4 | The author of a refused write is told | Slice 4. `useOptimisticGameWrite` in `game.queries.ts` keeps the last refusal of a round or player write in the query cache. `onMutate` clears it, `onError` sets it and invalidates the game. `useWriteRefusal` reads it in the bids, results, scores and correction, so a refusal that lands after the sheet or the results closed shows in the footer of the screen in view. New `game.queries.test.tsx` (`test-query-hook`) | Two quick taps, the first refused and the second accepted: the refusal stays readable, and one GET follows |
| Result, badge | `−5`, then `2×−5` | Slice 4. `selectBonusBadge` in `game-scores.core.ts`, with the minus sign U+2212 | `game-scores.core.test.ts`: `−5` and `2×−5`, with `+10` and `2×10` as on the base, which prints `+-5` for a negative |
| Result, home | A square left of `Jouer` | Slice 5. New `site/src/components/molecules/ExpansionSwitch.tsx` (`molecule-presentational`), a `Button` with `aria-pressed`, gold when on. `Glyph.tsx` registers Lucide `compass`. `HomeScreen.tsx` puts both in one row. The code form moves to `JoinGameForm.tsx` (`organism-form`), because `HomeScreen.tsx` passes the 300 lines lint allows. Labels `Extension` and `Expansion` | `HomeScreen.test.tsx`: off on a new phone, `aria-pressed` follows the tap, the create request carries the choice |
| B2, B12 | The phone remembers the switch on the tap | Slice 5. `hasRememberedExpansion` and `saveHasExpansion` in `site/src/lib/roster.store.ts`. See *Mount-time contract* | `HomeScreen.test.tsx`: tapped, unmounted, mounted again, still on with no game created |
| B6, B12 | Seats follow the deck | Slice 5. `canSeatAnother(table, hasExpansion)` and `selectTableGap(table, hasExpansion)` in `roster.core.ts`, which also gives the reason `Jouer` is off. `rememberRegulars` keeps `max(16, table length)` | `roster.core.test.ts`: 71 seated and switched off keeps 71 and cannot start. A table of 20 is remembered whole |
| B8 | Colours repeat above eight | Slice 5. No code: `suggestMark` in `domain/player-mark.core.ts` repeats them by seat, and `selectFreeMark` in `roster.core.ts` falls back on it. Tests only | `player-mark.core.test.ts` and `roster.core.test.ts` at the ninth seat |
| Scores, invite | Two screens scroll one list above a footer in view | Slice 6. `ScrollList.tsx` gains `isOrdered` for an `<ol>`. `ScoresScreen.tsx` uses it in a `min-h-0` panel. `InviteScreen.tsx` goes from `min-h-svh` to `h-svh` and uses it | Walk at twelve players. `small-window.test.tsx` on both screens at eight players, unchanged in result |
| Scores, grid, D5 | The grid scrolls sideways above eight, its round number in view | Slice 6. `ScoreGrid.tsx`: the column minimum divides by eight at most, the round cell is `sticky left-0` over one backdrop that stays at the top left of the grid, so the wood shows no seam, the corner sits above both, and `data-scrolls-sideways` is set above eight players | Walk at twelve players, and `/visual-validation` scrolls the grid |
| Correction at ten cards | The sheet fits with every card lit, an ability open and a refusal | Slice 6, found by the walk. `AbilityStrip.tsx` gains the placement `besideTwoRowsOfBonuses`. `EntryCorrectionSheet.tsx` uses it with the expansion, and passes the refusal as the sheet's `notice` | `small-window.test.tsx`, and the walk's corrections at twelve players |
| Test strategy, walk | Screens at twelve players | Slice 6. `table.fixture.ts`: `Table.hasExpansion`, and full counts from `selectMaximumBonusCount`. `screen-walk.ts`: home with the switch on, invite, bids, results, correction, ranking and grid | Gate 6 names those screens with no defect |
| D6 | The Mermaid and Skull King counts stay as they are | (no code) | The spec's rules change only the pirate maximum |
| Out of scope | Pirate powers, two-player rules, a choice of single cards | (out of scope) | No file |
| Pattern coherence | No new dependency or state library | The new state uses the existing three: query cache, `roster.store.ts` and component state. The one-kind write replaces the six-count write, and no second write path stays | `git diff deacfb408 -- apps/skull-king/package.json` is empty |

## Mount-time contract

| State | External system | Call | History mode | When |
|---|---|---|---|---|
| `hasExpansion` of the home screen | `localStorage`, key `skull-king.expansion` | `deviceStorage.getItem` in the `useState` initialiser. An absent or malformed value reads false | N/A | initial render |
| `hasExpansion` of the home screen | `localStorage`, key `skull-king.expansion` | `deviceStorage.setItem` | N/A | on the tap. Never on mount, never at creation |

## Risk register

| Risk | Severity | Mitigation in plan | Detection if it slips |
|---|---|---|---|
| A large game exceeds what the socket carries. The write commits, then the push throws and the author reads a failure. Measured on a stub of the view at round 10 with 16-letter names: 31,169 bytes at 8 players, 46,207 at 12, 132,660 at 35. AWS documents 128 KB a message and 32 KB a frame | high | Slice 3, limit at 32,000 bytes. No eight-player game takes the new path in that measure | The 40-player API test. In production, a 5xx on a game write with `broadcast.connections` above 0 in its wide event |
| The second of two same-card writes wins in silence | high | The count is compared inside the transaction that holds the game row | The two-order test. In production, `refusal.reason = bonus-changed` shows the refusals that happen |
| A tap refused behind a later accepted tap is never shown, because `useMutation` exposes its last call alone (read in query-core 5.108.7) | high | Slice 4 keeps the last refusal in the query cache, which outlives the sheet and the results | `game.queries.test.tsx` and a case in `ScoresScreen.test.tsx` that closes the sheet first, and one in `RootPage.test.tsx` that closes the round first |
| A phone whose socket is down shows an old count and is refused at every tap | medium | A refusal refetches the game | The GET asserted in `game.queries.test.tsx`. In production, repeated `bonus-changed` on one game |
| A tab still on the old bundle sends nothing its author saw. Its bonuses, bids, tricks, abilities and player edits are refused until it reloads | low | Production holds no game (0, read 2027-01-01), so no table is mid-game at the deploy | `refusal.reason = value-out-of-range` on an entry or player route after the deploy |
| A caller computes the card count with the wrong deck | medium | The parameter is required, so the type check finds each caller | `my-games.core.test.ts` and `game-edits.core.test.ts` at nine players with the expansion |
| Draft PR #633 rewrites many of the same files, `game-write.core.ts` and `games.service.ts` among them | medium | Whichever merges second rebases, then runs gates 3 to 6 again. If #633 is first, this pull request also owes the `covering-tests.md` it introduces | Merge conflicts, then CI |
| The rulebook pictures are 187 px wide, against 430 for the others | low | Drawn at 44 px, they cover a screen of 4 pixels per point | `/visual-validation` compares the ten cards |
| Two phones changing one player's bid or tricks resolve to the last write | medium | Fixed in the fix round of the technical validation. The write carries `seen`, and the API refuses the later of two different values | The two-order tests of `games.controller.test.ts`. In production, `refusal.reason` of `bid-changed`, `tricks-changed` or `ability-changed` |

## Pre-flight gates

Each was run on the base on 2027-01-01, with the output under it.

1. `pnpm --filter @borso-app/skull-king run build`
   - Base: passes, `dist/sw.js 1.75 kB`.
2. Card pictures. `pdfimages -png -f 7 -l 7 rules.pdf a` and `pdfimages -png -f 9 -l 9 rules.pdf b` on the rulebook the spec links, then `a-002.png` is First Mate Con and `b-002.png` Davy Jones. `identify` on the two committed files prints JPEG, 187 or 188 px wide.
   - Base: both extracted and looked at, 188x263 and 187x260. `a-004.png` is Walk the Plank, not wanted.
3. From `apps/skull-king`, `pnpm exec vitest run --project core domain api/src/games site/src/lib`
   - Base: 36 files, 433 tests pass.
4. From `apps/skull-king`, `pnpm exec vitest run --project core site/src/small-window.test.tsx site/src/narrow-window.test.tsx site/src/sw/sw-cache.utils.test.ts`
   - Base: 3 files, 29 tests pass.
5. `pnpm --filter @borso-app/skull-king run test:e2e api/src/games/games.controller.test.ts`
   - Base: 1 file, 42 tests pass. Running vitest directly fails, because this script starts the database.
6. `pnpm screens skull-king --only 'twelve|expansion|home, signed out|ranking, running'`. Every new screen name holds `twelve` or `expansion`.
   - Base: no defect on 15 screens and sheets, 336 measures. None of the 15 is a new one yet.
7. The success query of the spec, `SELECT count(*) FROM game WHERE has_expansion AND phase = 'finished'`, on the migrated local database.
   - Base: 0, on the local test database with the column added in a transaction then rolled back. `APP=skull-king scripts/db-read.sh "SELECT count(*) FROM game"` reads 0 in production.
8. `/technical-validation docs/features/skull-king/expansion-cards/spec/spec.md`
9. `/visual-validation docs/features/skull-king/expansion-cards/spec/spec.md`

## Open questions / unknowns

None blocks the implementation. The points the spec left open are settled in its *Decided after the go*.

- The socket sizes come from a stub built on the base types, not from a real 35-player game. The API test of slice 3 settles it.

## Missing technical skills

- Real-time payloads on API Gateway. No skill says what a socket message may weigh, and the spec lifted the player limit without meeting it.
