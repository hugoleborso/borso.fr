# Invariants of archipel, in `domain/views`

The rules the terms of [the vocabulary](../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/archipel/`.

## View

- No view holds a deck, so no reader learns what is left to draw.
Held by: `seat-view.types.test.ts` › carries no deck, so no reader learns the order or the makeup of what is left to draw
- A view shows every other seat as counts and never its cards.
Held by: `seat-view.types.test.ts` › shows the other seats only as counts, never their cards
- A view never holds the pool the hidden sea tiles are drawn from.
Held by: `seat-view.types.test.ts` › keeps the pool of hidden sea tiles out of the view
- A view never holds a progress deck or another seat's progress cards.
Held by: `seat-view.types.test.ts` › keeps the progress decks and every seat’s progress cards out of the view
- The socket pushes a view, never the whole game state.
Held by: `live-message.types.test.ts` › carry a seat view and never the whole game state, which holds every hand
- A seat sees its own hand, development cards and progress cards, and only
  counts of every other seat.
Held by: `seat-view.core.test.ts` › shows a seat its own cards and only counts of the others
- A spectator sees counts only and has nothing to play.
Held by: `seat-view.core.test.ts` › shows a spectator and a replay reader counts only, with nothing to play
- Hidden victory point cards never count in a seat's public points.
Held by: `seat-view.core.test.ts` › never counts hidden victory point cards in a seat public points
- Once the game is finished, every seat's points count its hidden victory point
  cards, so the end screen shows the real score.
Held by: `seat-view.core.test.ts` › reveals hidden victory point cards in every seat points once the game is finished
- The development deck and the balanced dice show as counts, never as their
  content.
Held by: `seat-view.core.test.ts` › shows the decks and the balanced dice as counts only
- The hidden sea tiles show as a count, never as their terrains or numbers.
Held by: `seat-view.core.test.ts` › shows the hidden sea tiles as a count and the rest of the sea as it is
- Progress cards show to their holder and as counts to everyone else.
Held by: `seat-view.core.test.ts` › shows progress cards to their holder and as counts to everyone else
- A view carries the barbarian strength and each seat's active defender
  strength, so no screen sums the defenders itself.
Held by: `seat-view.core.test.ts` › shows the barbarian strength and the active defender strength of every seat
- What a player has picked for a decision stays while that decision stays open,
  whatever the other seats do.
Held by: `site/src/components/organisms/DecisionSheets.test.tsx` › keeps the picked cards while other seats play and the same decision stays open
- The next decision starts with nothing picked, even one of the same kind.
Held by: `site/src/components/organisms/DecisionSheets.test.tsx` › starts the next decision of the same kind with nothing picked
- A picked card the player no longer holds is dropped from the pick.
Held by: `site/src/components/organisms/DecisionSheets.test.tsx` › drops a picked card the player no longer holds, and sends only held cards
- A move begun on the board stays while other seats play, as long as the rules
  still allow it.
Held by: `site/src/components/organisms/Board.test.tsx` › keeps a move under way while other seats play, and drops it for good once it is no longer legal
- A choice open on the board stays while other seats play, and offers only the
  actions still allowed.
Held by: `site/src/components/organisms/Board.test.tsx` › keeps an open choice while other seats play, with the actions still legal, and closes it for good without any
- The actions a seat may take come from the rules, so no screen re-derives
  them.
Held by: `seat-view.core.test.ts` › gives a seat the actions the rules allow it, and copies the public state as it is
- The same state gives the same reader the same view on every call.
Held by: `seat-view.core.test.ts` › gives the same view of the same state to the same reader on every call
- In the log a drawn development card shows to its buyer only.
Held by: `record-view.core.test.ts` › shows a drawn development card to its buyer only
- In the log a stolen card shows to the thief and the victim only.
Held by: `record-view.core.test.ts` › shows a stolen card to the thief and the victim only
- In the log the cards a seat gives, takes or puts back show to that seat
  only.
Held by: `record-view.core.test.ts` › shows the cards a seat chose to give, take or put back to that seat only
- Only the seat a robot holds reads the summary of its absence, because it tells
  the cards the seat received and lost.
Held by: `absence-summary.core.test.ts` › says nothing to another seat, a spectator or a replay reader
- The summary of an absence starts at the latest takeover, and is gone once the
  seat is taken back.
Held by: `absence-summary.core.test.ts` › starts at the latest takeover, and says nothing once the seat is taken back

## Replay

- Only a finished game has a replay, so no running hand is ever shown.
Held by: `replay-view.core.test.ts` › refuses a game still running, whose hands are still secret
- The replay of a finished game shows every hand at every revision.
Held by: `replay-view.core.test.ts` › shows every hand of a finished game at the revision asked, with every record whole
- The state at a revision is the fold of the records up to it.
Held by: `replay-view.core.test.ts` › rebuilds the state at a revision from the records up to it
- The replay reader sees every draw of the log.
Held by: `record-view.core.test.ts` › shows the replay reader of a finished game every draw

## Peek

- A seat that picks cards from another seat's hand or progress cards sees
  them while it picks, and no other reader does.
Held by: `seat-view.core.test.ts` › shows a seat the hand or the progress cards a progress card lets it pick from, and no one else
