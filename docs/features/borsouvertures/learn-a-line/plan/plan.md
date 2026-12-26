# Plan — Learn an opening line by line

> Pair with [`../spec/spec.md`](../spec/spec.md). `B` is a behaviour of that spec. The plan starts from the branch once `analyse-my-moves`, `replay-the-opening` and `take-back-a-move` are in it.

## Shape

A line pass is a machine of its own. The review machine keeps the traps and the names, and loses the move cards. What a line owes is a pure projection of the review events.

```ts
// site/src/decks/line-moves.core.ts
interface LineMove {
  plyIndex: number;
  mover: Side;
  fenBefore: string;
  fenAfter: string;
  uci: string;
  san: string;
  facts: MoveFacts;
  idea: Idea | null;
  cardId: CardId | null; // null on the opponent's moves
}

// site/src/review/line-progress.core.ts
interface LineRef { deckId: string; lineName: string }
interface LineProgress extends LineRef {
  isLearned: boolean;      // every reader move has a review event
  dueCardIds: CardId[];
  askedFromDay: CalendarDay | null; // a personal line that is not learned
  lastAnsweredAt: string | null;
}

// site/src/review/line-pass-machine.utils.ts
type LinePassMode = 'guided' | 'memory';
interface LinePass extends LineRef { mode: LinePassMode; ply: number; missedMoves: CardId[] }
type LinePassPhase =
  | 'idle' | 'opponent-moving' | 'asking'
  | 'wrong-shown'  // the wrong move and its mark, 700 ms
  | 'correcting'   // the arrow and the idea, he plays the right move
  | 'line-ended' | 'completed';
interface LinePassStart {
  lines: PreparedLine[];                  // deck, side, LineMove[], first mode
  cardIdsToStore: ReadonlySet<CardId>;    // read once, minus what this session stored
  onCompleted: () => void;
}
```

`app-screen.core.ts` gains `{ kind: 'line-session'; deckId: string; lineName: string }`. `review-session` keeps its shape. With no deck it is the daily review, with a deck it asks that deck's traps, or its names.

`DailyPlan` becomes `{ day, lines: LineRef[], dueCardIds, newCardIds }`, where the two lists hold traps and names only.

## What the shipped decks hold

Measured on `site/public/decks.json`, built from this branch, with a script that replays each line and calls the app's own parser and scheduler.

| Fact | Consequence |
| --- | --- |
| 89 lines, 793 reader moves. Each has a card, and the card's move is always the line's move. | A line can be learned from the events alone. |
| All 21 Vienna lines and all 18 Grand Prix lines hold a move whose card belongs to the Caro-Kann deck, `1. e4`. A position's card belongs to the first deck that has it. | A card is looked up in the line's own deck, then in the other content decks. With the deck alone, these 39 lines would never be learned. |
| No line is covered by the other lines of its deck, in deck order or together. | No shipped line becomes learned without being played, so B10 and B17 agree. |
| No line meets a position twice. | A card is asked once per pass. |
| 6 lines end on an opponent's move, 4 in Vienna and 2 in Grand Prix. | The last reply plays alone before the end screen. |
| `opening-names` has 25 cards and no line. | "Every line is learned" is false for a deck with no line. |
| One reader move promotes, to a knight, `7... fxg1=N+` in the Lasker Trap. | See the queued promotion in the risks. |

## How each spec decision becomes code

| Spec ref | Decision | Where it lands | Self-check |
|---|---|---|---|
| Q "How is a line learned?", B5, B7 | Guided, then memory, with no tap between | `line-pass-machine.utils.ts`. The last guided move publishes the starting position in `memory` mode after 900 ms. The header names the pass. | machine test: one `start`, only his moves, reaches `memory` ply 0 |
| B5, B6 | Arrow, notation, idea. Another move is refused | `playMove` answers `ignored`, so `BoardView` puts the piece back. No event, no timer. | machine test: guided pass stores nothing, a wrong move leaves the snapshot identical |
| B8, B9 | The line in one go, a miss is marked, shown, then played by him | phases `wrong-shown` then `correcting`. The board returns to the position before his move, with the arrow. *Montrer* goes straight to `correcting`. | machine test on each path |
| B9 | A missed move comes back at the end of the line | a return queue in the machine, from the opponent's move before it. Missed again, it goes to the back. Found, it calls `storeReturnFind`, as today. | machine test: two misses, two returns |
| B10, B17, Q "Is learned stored?" | Read from the events | `line-progress.core.ts`, over `replayCardStates` | unit test with old events only. Gate test below |
| B10, B16 | First answer of a pass, for a due or new move, and any miss | one function, `listCardIdsToStore`, in `line-progress.core.ts`. The machine stores a recall when its card is in that set, and a miss always. | machine test: a card shared by two lines of one session stores one recall |
| B11 | End of the line: moves known, the next line to learn, *Revoir la ligne* | `LineEnd` molecule in the panel of the same board stage. *Revoir la ligne* opens `DeckLineStepper`. In the daily review the main button is *Suivant*. | page test |
| B1, B2, B3 | *Lignes* first, learned marks, count, *Apprendre* or *Réviser* | `DeckPage.tsx`, `DeckLineRow.tsx`, `selectDeckAction` in `line-progress.core.ts` | page test on a fresh reader with `newCardsPerDay` at 0 |
| B3 | Due lines of the deck, else the one played longest ago | `selectDeckAction`, on `dueCardIds` then the oldest `lastAnsweredAt` | unit test. Blocked by question 1 |
| B4 | *Pièges* and *Jouer* | `DeckPage` sections `lines`, `traps`, `play`. A deck with no trap has no *Pièges* tab. *Pièges* starts `review-session` with the deck, on its due then new traps whatever the daily number, else on all ten. | page test |
| B12 | The fewest lines that cover the due moves | `selectLinesToReview`: takes the learned line with most uncovered due moves, ties in deck order. A due move that no learned line holds is left out. | unit test: a line whose due moves were played earlier is absent |
| B13 | A personal line comes back the day after, guided when not learned | `askedFromDay` is the latest `dueFromDay` among its moves without an event. `dueFromDay` stays on the card. | unit test: a new line that shares moves with an older one does not come the same day |
| B14, Q "Traps and names" | After the lines, due then new, and only started decks bring traps | `daily-plan.core.ts`: `buildDailyPlan` filters out move cards, `countCardsIntroducedOn` counts traps and names | unit test: ten moves answered today leave the number whole |
| B15 | Counts, and a line to learn when empty | `DeckDailyReview.tsx`, `DailyCounts.tsx`. The line offered is the next one of the deck he answered last, else of the first deck. | page test |
| B12, B14 | One session, two machines | `review-session-opening.setup.ts` starts the line machine, whose `onCompleted` starts the review machine. `ReviewSession.tsx` draws whichever is active, and adds both counts in `ReviewSummary`. `review_session_started` moves here, so it is sent once. | page test: a line, then a trap, one summary, one start event |
| B18 | Notation in the language | `formatLocalizedMoves`, already used by the training. Today every deck screen writes English letters in French. The line session, the stepper, the trap and name bodies and the deck game follow. | `OpeningTrainerPage.french.test.tsx` reads `Cc6` |
| B18, B19 | Board stage, no bar | `LineSession.tsx` mounts `BoardStage` and passes `evaluationBar={null}` | `OpeningTrainerPage.evaluation-bar.test.tsx` |
| Mockup | The header counts his moves, so `3... d4` in the Lasker Trap reads 3/8 | `selectPassPosition` | unit test |
| Edge: leaving | Nothing plays afterwards | `leave` publishes a new snapshot, and a timer runs only on the snapshot that scheduled it, as in the training machine | machine test: fire the timer after `leave` |
| Edge: store that cannot open | Session kept in memory, banner on the summary | unchanged stores, `LineSession` ends on the banner of today | `OpeningTrainerPage.unavailable-store.test.tsx` |
| Edge: a line removed, a deck emptied | A `LineRef` that no longer resolves is dropped | `prepareLines` skips it, `selectAppScreenView` sends an unknown deck to the list | unit test on both |
| Production | `line_learned` with its deck | `error-reporting.core.ts`, sent by the machine when the pass of a line not learned at its start ends. `card_reviewed` stays. | machine test: once, never on a review |
| Subtraction | Move cards leave the review machine | delete `MoveCardBody.tsx`, `buildMoveReviewCard`, `findOpponentMove`, `selectDeckSessionCardIds` for moves, `decks.nothing-to-review`. `ReviewCard.card` becomes `NameCard \| TrapCard`. | `grep -rn "MoveCardBody\|findOpponentMove" site/src` prints nothing. Today it prints 4 files |
| Vocabulary, documents | *Learned line*, *guided pass*, *pass from memory*. *Daily plan* and *New* change too | `VOCABULARY.md`, `DESIGN.md` | read after the other agent's change |
| Database, dependency, ADR | None | (no change) | `git diff --stat` shows no `api/`, `domain/` or lockfile change |
| Out of scope | Line names, new content, the scheduler, the *Ouvertures* training, the Stockfish game | (out of scope) | `scheduler.core.ts` is untouched |

**Pattern coherence.** No new dependency and no new state pattern. The line machine follows `state-machine-module`, its singleton `machine-singleton`, its effects reuse `reviewEffects`.

**What reads the log and does not change.** `coach/mission.core.ts` counts a recalled move in the *Ouvertures* mission. `ratings/points.core.ts` pays 5 points per recalled move, once per card and day. Move cards have no rating, so they never move a rating. `retention.core.ts` counts due answers only.

## Slices, in order

1. **Rules.** `line-moves.core.ts`, `line-progress.core.ts`, and the gate test on the built decks. No screen changes.
2. **Machine.** `line-pass-machine.utils.ts`, its driver and singleton, `line_learned`.
3. **Line session.** The screen kind, `LineSession.tsx`, `LinePassPanel` and `LineEnd`, the notation. A tap on a line of the deck page opens it.
4. **Deck page.** Tabs, learned marks, *Apprendre* and *Réviser*, traps.
5. **Daily review.** The plan, the chained session, *Aujourd'hui*, then the subtraction. This slice alone removes the old path, so the app works after each one.
6. **Documents and catalogues**, then the two validations.

## Where this meets the other agent's change

| File | Theirs | Ours |
| --- | --- | --- |
| `BoardView.tsx` and its motion | slide only, no tilt | read only. The guided refusal relies on `onMove` answering `false` |
| `EvaluationBar.tsx`, `BoardStage.tsx` | 12 px bar | read only |
| `DeckGame.tsx`, deck game machine | take-back button | notation of the last move. `DeckPage` still reads `isDeckGameOn` |
| `line-stepper.utils.ts` | the replay arrows or the analysis may reuse it, as `GamePage` does | keep its exports and their names |
| `localized-notation.utils.ts` | the analysis writes moves with it | read only |
| training machine, `TrainingAskedCard.tsx` | played moves, replay step | untouched |
| `fr.json`, `en.json` | `training`, `opponent` | `decks`, `today`, `review` |
| `DESIGN.md`, `VOCABULARY.md` | board motion, bar, analysis | deck page, session, daily plan. Written last |

## Risk register

| Risk | Severity | Mitigation in plan | Detection if it slips |
|---|---|---|---|
| The daily review grows past what he can play. See question 1 | high | the storage rule sits in one function, and the fewest lines are chosen | `card_reviewed` counts per day in Sentry |
| A line move finds no card, so its line is never learned | high | lookup across the content decks. Gate test: every reader move of every built line resolves to a card with the same move | no `line_learned` for a deck that is opened |
| A shared move stores two recalls in one session | medium | the machine removes what it stored from `cardIdsToStore` | unit test, and two events of one card in one day through `scripts/db-read.sh` |
| A stale timer plays on another line | medium | snapshot identity, `leave` replaces the snapshot | machine test |
| `7... fxg1=N+` played before the reply lands becomes a queen, because `BoardView` queues every promotion as one | medium | a queued move on the right squares with another piece is refused, so the move is asked again and nothing is stored. A piece he picked himself is a wrong move (agent, reversible) | machine test on the Lasker Trap |
| Three rows of text do not fit the 15 rem panel in the end screen or in a correction | medium | `IdeaPanel` cuts at three lines and opens its sheet | `/visual-validation` at 375×647 and 844×390 |
| The page tests that walk the old deck page and session break | low | rewritten in slices 4 and 5: `OpeningTrainerPage.test`, `.explorer`, `.evaluation-bar`, `.unavailable-store`, `.french`, `ReviewSession.test`, `DeckRow.test`, `app-screen.core.test`, `daily-plan.core.test` | `test:core` |
| Progress is lost | low | ids, events and scheduler untouched | the replay golden log of `scheduler.core.test.ts` |

## Pre-flight gates

1. `pnpm --filter @borso-app/borsouvertures build`. Passes on the base on 2026-12-25.
2. `pnpm --filter @borso-app/borsouvertures test:core`. The review, deck, personal deck, navigation and first page tests pass on the base, 389 tests.
3. The gate test of slice 1 fails when the lookup is limited to the line's own deck. Its count on the base is 39 lines.
4. `/technical-validation docs/features/borsouvertures/learn-a-line/spec/spec.md`.
5. `/visual-validation docs/features/borsouvertures/learn-a-line/spec/spec.md`.

## Open questions / unknowns

Settled on 2026-12-25, each as recommended below: rule (c) for 1, (a) for 2, 3 and 4, and the two new texts for 5. The spec carries the answers.

1. **B16 makes the daily review heavy, and B3 cannot find the line played longest ago. Blocks `listCardIdsToStore` and `selectDeckAction` in slice 1.** A move that is not due counts only when it is missed, so it can only come back sooner. Replaying a line also leaves no trace when nothing is due, so *Réviser* would offer the same line again. *Précision par deck* drops for the same reason.

   A simulation gives the scale. One new line a day, 10% of new moves missed, later moves forgotten on an approximate forgetting curve, three random seeds, average of days 60 to 90. The reader is modelled, so read the ratio and not the figures.

   | Rule | Lines a day | Moves played a day |
   | --- | --- | --- |
   | (a) B16 as written | 21 to 25 | 193 to 223 |
   | (b) A move that is not due stores nothing | 12 to 14 | 106 to 130 |
   | (c) The first answer of each move that day is stored, and every miss | 8 to 9 | 69 to 79 |

   Recommendation: (c). It settles B3 and the accuracy too. Its cost is the one B16 wanted to avoid, the shared first moves come due less often. They are still replayed with each line, and a miss brings them back the next day. A line replayed on another day also pays its points again.

2. **Removing a personal line. Blocks slice 3.** *Retirer* is in the stepper, one tap from the list. After B4 the stepper opens only at the end of a session. (a) *Retirer* in the header of the line's session, for personal lines. (b) Only at the end. Recommendation: (a).
3. **The deck of names has no line. Blocks slice 4.** (a) Its page keeps one button, *Réviser*, and no tab. (b) It leaves the list of decks. Recommendation: (a), nothing disappears.
4. **B15 counts lines and new cards, so due traps and names are counted nowhere. Blocks slice 5.** (a) *lignes* and *cartes*, where cards are due and new traps and names. (b) As written. Recommendation: (a).
5. **Two texts still count moves as cards. Blocks slice 5.** The list of decks says « 105 cartes · 0 à revoir · 105 nouvelles », and the summary « 4 cartes à revoir demain ». Recommendation: « 3 / 19 apprises » on the list, and the lines and cards of tomorrow in the summary.

## Missing technical skills

- None.
