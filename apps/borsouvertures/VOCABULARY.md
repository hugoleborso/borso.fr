# Vocabulary — borsouvertures

`borsouvertures` is a progressive web app for learning chess openings, with a
small API that syncs one account. It ships hand-written decks that a reader reviews a few cards a day,
on a schedule that asks each card again when it is about to be forgotten. It
also ships a book built from the Lichess `chess-openings` tables, which the
Explore tab opens as a board: the reader plays moves, sees which openings,
variations and lines each book move leads to, and adds a line he likes to his
personal deck, "My lines". The reader's settings live in one localStorage
record. What a reader has reviewed and the lines he added live in two logs of
events in the browser's IndexedDB. Every screen works without the API. The one
account, the owner's, also pushes its events to the API and pulls the events of
its other devices.

This file names the things the application talks about. Use these words in
identifiers, file names, commit messages and specs. Every claim below is taken
from the type, pure helper or machine named beside it.

The rules each term holds, and the tests that hold them, sit beside the code
in the `INVARIANTS.md` its `Invariants:` line names. The repository's own
words are in [`docs/VOCABULARY.md`](../../docs/VOCABULARY.md).

## Account

The one synced identity, the owner's. There is no sign-up and no route that
creates it.

Lives in: `api/src/auth/`, `site/src/lib/queries/account.queries.ts`,
`site/src/review/`

Invariants: `api/src/auth/INVARIANTS.md`

## Advice

The one message the coach says today, with a mood and the action its button starts.

Lives in: `site/src/coach/coach-advice.core.ts`

## Auto opponent

The automated reply that answers the reader's move in a game on a deck page. It
has a move source, `book` then `stockfish`.

Lives in: `site/src/opponent/deck-game-machine.utils.ts`, with the randomness
and the timer in `site/src/openings/machineEffects.ts`

## Blindfold drill

A vision card whose board shows an opening before its last one to three moves.
The question is about where the moves lead, and none writes its own answer in them. The board plays them after the answer.

Lives in: `site/src/training/vision/blindfold-cards.core.ts`

## Blunder

A move that costs the side that plays it 15 points of winning chances or more, from a position not already lost, and that is not a miss.

Lives in: `site/src/games/blunder.core.ts`, with its cards in `site/src/games/blunder-cards.core.ts`

Not to be confused with: a miss, which lets a chance go, or a missed card, which is an answer in training. A blunder was played in a game.

## Board stage

The layout of every screen that shows a board: a header, the board and a panel, exactly as high as the screen.

Lives in: `site/src/components/atoms/BoardStage.tsx`

## Board theme

The palette the board is drawn with. `veillee`, the default, reads the tokens of
the stylesheet.

Lives in: `site/src/theme/boardThemes.utils.ts`

Not to be confused with: the persisted field, which is named `boardStyle`. The
two names are the same thing.

## Book

The lines of the openings dataset the explorer matches the moves played
against. The page of a game adds the lines of the reader's decks and the openings the app does not train.

Lives in: `site/src/explorer/explorer.core.ts`, and `site/src/games/game-book.core.ts` for the page of a game

## Book exit

The first move of a game that reaches a position the book does not hold, with who played it. When no line goes further, the book ends and nobody left it.

Lives in: `site/src/games/game-book.core.ts`

## Book move

A move the book knows from the position on the board.

Lives in: `site/src/explorer/explorer.core.ts`

Not to be confused with: a deck's book move, the deck move a card expects or
the auto opponent plays.

## Card

One question the scheduler asks again: a position of a deck where the reader
has exactly one move to play.

Lives in: `site/src/decks/card.core.ts`, with the stored shape in
`site/src/decks/deck.utils.ts`

Not to be confused with: a line, which is a whole move sequence. A line of 18
plies holds nine reader moves, so up to nine cards.

## Card analysis

The board screen a reader opens from the verdict of a card that asked for moves. He steps through his moves and the solution, and tries ideas on it. Nothing in it is stored.

Lives in: `site/src/training/card-analysis.core.ts`, shown by `site/src/components/organisms/CardAnalysisScreen.tsx`

Not to be confused with: a game analysis, which is the search for the blunders of a played game.

## Card ratings

The rating of each card already loaded, by card id. Coach, Progress, the session and the statistics read the same map, so their figures agree.

Lives in: `site/src/ratings/card-ratings.core.ts`

## Catalogue of plans

The closed list of the strategic aims a strategy card can offer, such as "Trade your bad bishop". Each has an id and a label in both languages. A label names no move, no square and no piece letter. Two plans that are the same aim in a position are twins, and no card offers both.

Lives in: `content/training/plans.json`, checked by `scripts/training/`

## Clock signal

A time problem read in his rapid and blitz games, with its figure.

Lives in: `site/src/coach/clock.core.ts`

## Coach character

The free-licensed figure the reader picks to speak for the coach.

Lives in: `site/src/coach/coach-character.core.ts`, drawn by `site/src/components/atoms/CoachAvatar.tsx`

## Coach character setting

The character the reader picked for his coach. A device that never picked one has `flame`.

Lives in: `site/src/state/persistedState.utils.ts` (`coachCharacter`)

## Coach day

The points, flame, level and missions of today, projected from the log.

Lives in: `site/src/coach/coach-day.core.ts`

## Combo

The number of cards recalled in a row in one session. It is drawn hotter at 3, 5 and 10, and it never changes the schedule.

Lives in: `site/src/training/training-view.core.ts`

## Daily goal

The points a reader earns in a day to keep the flame, 100 until he picks another in the settings. Reaching it stops the session for one celebration.

Lives in: `site/src/ratings/daily-goal.core.ts`

## Daily plan

What a reader is asked today: the learned lines that hold a due move, each played whole, then the traps
and names due, then new ones up to *New cards per day*.

Lives in: `site/src/review/daily-plan.core.ts`

## Deck

A hand-written set of lines for one side, with one idea per reader move, that a
reader learns line by line, with traps to review.

Lives in: `content/decks/`, built by `scripts/decks/deck-build.core.ts` and
read through `site/src/decks/deck.utils.ts`

Not to be confused with: an opening, which is an entry of the Lichess book that
Explore reads. A deck is content written for this application. A personal deck
is a deck the reader built in Explore, not a content file.

## Deck line event

The immutable record of one line added to or removed from a personal deck.

Lives in: `domain/deck-line-event.core.ts`, stored by
`site/src/personal-deck/deck-line-event-store.adapter.ts`, synced by
`api/src/deck-line-events/`

Invariants: `domain/INVARIANTS.md`

## Due

The state of a card whose scheduled day has come. A line is due when one of its moves is.

Lives in: `site/src/review/due.core.ts`, with the schedule in
`site/src/review/scheduler.core.ts`

## ECO code

The Encyclopaedia of Chess Openings classification the source row carried.

Lives in: `site/src/openings/types.ts`

## Edge

How far an opening sits above the reader's own level: in games against his rating in the same games, in training against his rating over every opening.

Lives in: `site/src/ratings/rating-gap.core.ts`

## Evaluation bar

The thin bar beside a board that shows how Stockfish rates the position, with
White's share filled from White's side and the evaluation written as text.

Lives in: `site/src/opponent/stockfish-evaluation.core.ts`, with the query in
`site/src/lib/queries/stockfish-evaluation.queries.ts` and the bar in
`site/src/components/atoms/EvaluationBar.tsx`

Not to be confused with: an outcome, which is what a review records. The bar
records nothing.

## Explore

The tab that opens the book as a board the reader plays on. The operator's words
were "an open deck"; the tab keeps its name, because a deck in this file is the
set of cards a reader reviews.

Lives in: `site/src/components/organisms/OpenExplorer.tsx`, with the moves played
in `site/src/explorer/explorer.store.ts`

## Found on return

The cards missed then found when they came back in the same session, kept on the device for one day. They move the missions and never enter the review log.

Lives in: `site/src/state/persistedState.utils.ts` (`foundOnReturn`), read by `site/src/coach/mission.core.ts`

Not to be confused with: a recalled card, whose first answer of the session is a review event.

## Game analysis

The blunders and the misses Stockfish found in one played game, and the grade of each move, kept on the device.
A game analysed before the grades holds none until it is analysed again.

Lives in: `site/src/games/game-analyser.utils.ts`, stored by `site/src/games/game-analysis-store.adapter.ts`

Not to be confused with: an evaluation, which rates one position on the bar and is never stored, or a card analysis, which is a screen.

## Grade

The one word that says how good a move of an analysed game is: book, brilliant, great, best, excellent, good, inaccuracy, mistake, miss or blunder.
*Book* is read from the book when the page opens, never stored.

Lives in: `site/src/games/move-grade.core.ts`, shown through `site/src/games/game-grades.core.ts`

Not to be confused with: the outcome of a card, which is recalled or missed.

## Hidden moves

The one to three moves a blindfold drill asks the reader to play in his head. Their
check signs are removed, because a sign would give the answer away.

Lives in: `site/src/training/vision/blindfold-lines.core.ts`

## Hurried move

A move the reader played with under 10 seconds on his clock when his turn came. Its blunder makes no card.

Lives in: `site/src/games/blunder-cards.core.ts`

## Guided pass

The first run through a line, with an arrow, the move and its idea at each reader move. It stores no answer.

Lives in: `site/src/review/line-pass-machine.utils.ts`

## Idea

The short text that explains one reader move: which piece goes where, and why.

Lives in: `site/src/decks/idea.utils.ts`, parsed by
`scripts/decks/ideas-markdown.core.ts`

## Import cursor

What an import has already read for one site and one player name, so the next one reads only the rest.

Lives in: `site/src/games/import-cursor.core.ts`

## Learned line

A deck line whose reader moves have each been answered once, right or wrong. It is read from the review
events and never stored.

Lives in: `site/src/review/line-progress.core.ts`

## Level

A named step on the total of points, from pawn to legend.

Lives in: `site/src/ratings/level.core.ts`

## Line

One row of the source dataset: a named move sequence.

Lives in: `site/src/openings/types.ts`, built by `scripts/build-openings.ts`

Not to be confused with: a variation, which is the group a line belongs to. A
line is always a leaf; a variation never is.

## Main opening

An opening a beginner meets first. It has a recognition sentence, a rating by
rank, and wrong names picked among the main openings that look most like it.

Lives in: `site/src/training/openings/opening-recognition.utils.ts`

## Miss

A move that lets go most of what an error of the other side just gave the side that plays it, and leaves it about where it stood before that error.
Only a miss of the reader makes a card, worded for the chance, which keeps the `blunder:` kind.

Lives in: `site/src/games/move-grade.core.ts`

Not to be confused with: a blunder, which leaves its side worse than before, or a missed card.

## Mission

One of the three things asked today: a skill and a number of cards to recall. A missed
card does not count, and a card counts once a day.

Lives in: `site/src/coach/mission.core.ts`

## Move

One ply, written either as UCI or as SAN.

Lives in: `site/src/openings/uciSquare.utils.ts`

## New

The state of a trap or a name that has no review event yet. A move is never new, its line is not learned.

Lives in: `site/src/review/daily-plan.core.ts`

## Opening

A top-level entry of the book: a named family of variations, such as the
Sicilian Defense.

Lives in: `site/src/openings/types.ts`, built by `scripts/build-openings.ts`

## Opening index

The names of every opening Lichess lists, by position key, built once and passed to
every lookup. The openings the reader trains come from `openings.json`, the others
from `untrained-openings.json`, which holds only what naming needs. It names a game by the last of its positions that ends a line.

Lives in: `site/src/openings-lookup/opening-lookup.core.ts`

## Opening progress

One row per opening he played: its games won, drawn and lost, the most played first.

Lives in: `site/src/ratings/opening-progress.core.ts`

## Openings dataset

The book as a file: `openings.json`, shipped twice and read once per page load.

Lives in: `site/src/openings/` (`openings-source.adapter.ts`, `loadOpenings.ts`,
`openingsResource.ts`)

## Other openings

The one row that groups the played games whose opening the lookup does not know.

Lives in: `site/src/ratings/opening-progress.core.ts`

## Outcome

What one review of a card ended in: `recalled` or `missed`.

Lives in: `domain/review-event.core.ts`, decided in
`site/src/review/review-machine.utils.ts`

Not to be confused with: out of book, which is the state of a position in
Explore. A review has an outcome, an explored position does not.

## Pass from memory

A run through a whole line with no arrow. It stores the first answer of the day to each move, and every
miss, and asks the missed moves again at the end.

Lives in: `site/src/review/line-pass-machine.utils.ts`

## Personal deck

A deck the reader builds in Explore, shown as "My lines", one per side.

Lives in: `site/src/personal-deck/`

Not to be confused with: a deck, which is a content file. The two build the same
`BuiltDeck`.

## Picked goal

A daily goal the reader picked, with the day it counts from. A day keeps the last goal picked on it or before it.

Lives in: `site/src/ratings/daily-goal.core.ts` (`PickedGoal`)

## Piece in danger

A piece or a pawn the opponent can legally take, when nothing defends it or
when the taker is cheaper.

Lives in: `site/src/training/reflex/reflex-position.core.ts`

## Piece set

The drawings of the twelve pieces. `veillee` is the default.

Lives in: `site/src/theme/piece-sets.utils.ts`

## Played game

A finished standard game of the reader, imported from Chess.com or Lichess and kept on the device under his player name.

Lives in: `site/src/games/played-game.types.ts`, stored by `site/src/games/played-game-store.adapter.ts`

Not to be confused with: a game on a deck page, which lives in the machine's current run and is never stored.

## Played moves

The moves on the board of a training card since its question, in UCI: the reader's and the replies, the wrong one included. An answer he asked to see is not one of them.

Lives in: `site/src/training/training-machine.types.ts` (`playedMovesUci`)

## Player name

The name the reader types for a game site. Only the games imported under the current names show.

Lives in: `site/src/state/persistedState.utils.ts`

## Ply

One half-move, by one side.

Lives in: `site/src/decks/card.core.ts`

## Points

What a recalled card pays, from the seconds it is guessed to take and how far it sits above the reader's rating. An answer pays by the rule of its own day.

Lives in: `site/src/ratings/points.core.ts`

## Position key

The stored name of a position: the first four fields of its FEN, joined by one
space.

Lives in: `domain/position-key.core.ts`

Not to be confused with: a FEN, which is the full six-field string a board is
drawn from.

## Position type

A family of positions the reader learns to recognise, such as the isolated queen pawn, with an idea and plans for each side. Its card asks for the name of the type a board shows.

Lives in: `content/training/patterns.json`, `site/src/training/content/pattern-cards.core.ts`

Not to be confused with: an opening. Several openings lead to one position type.

## Preview

The small static board shown beside a named deck, line or book move.

Lives in: `site/src/openings/previews.utils.ts`

## Puzzle

A Lichess problem the application ships: a position, the opponent's move, and
the solution the reader has to find. It becomes a training card.

Lives in: `site/src/training/puzzles/puzzle-document.core.ts`, picked by
`scripts/puzzles/puzzle-selection.core.ts`

Not to be confused with: a trap, which is a puzzle picked for a deck.

## Reflex position

What a reader has to count on a tactics puzzle before he plays: his checks, his
captures and his pieces in danger.

Lives in: `site/src/training/reflex/reflex-position.core.ts`

## Replayed line

A line of the shipped book, or of the untrained openings, with each of its positions. Lines that start alike
share the positions they have in common.

Lives in: `site/src/openings-lookup/replayed-lines.core.ts`

## Replay of an opening

The steps back and forward through the moves that lead to an opening card, before the reader names it.

Lives in: `site/src/training/opening-replay.core.ts`

Not to be confused with: a replayed line, which is a line of the book with each of its positions.

## Retention

The share of due cards recalled on the first try, per deck and per week.

Lives in: `site/src/review/retention.core.ts`

Not to be confused with: accuracy, which is the share recalled over every
stored review of a deck, due or not.

## Review

One answer a reader gives to one card.

Lives in: `site/src/review/`

## Review event

The immutable record of one review, and the only thing progress is made of.

Lives in: `domain/review-event.core.ts`, stored by
`site/src/review/review-event-store.adapter.ts`

Invariants: `domain/INVARIANTS.md`

## Session

One mounted board asking lines or cards, from the moment its machine starts until the
component unmounts.

Lives in: `site/src/components/organisms/LineSession.tsx` and `ReviewSession.tsx`, with the mount hook
in `site/src/lib/session-start.hook.ts`

## Side

The colour the reader plays, and therefore the board's orientation.

Lives in: `site/src/state/persistedState.utils.ts`

## Skill

One of the nine things a reader trains. It names the source of the cards, the session length and the tile on Train.

Lives in: `site/src/training/session-selection.core.ts`

## Retired card

A card that left the content. It keeps its last rating, so the points, the streak and the skill rating it gave stay the same. Whoever removes a rated card adds it here.

Lives in: `site/src/ratings/retired-cards.core.ts`

## Starting move

The move that starts a plan in the position of a strategy card. The reader sees the one of the right plan after his last answer, as an arrow on the board and by name in the explanation.

Lives in: `site/src/training/training-card.types.ts`, `site/src/training/training-view.core.ts`

## Step

One thing a training card asks: a choice, a line of moves, or squares to tap. The card is recalled when every step is right.

Lives in: `site/src/training/training-card.types.ts`, `site/src/training/training-machine.utils.ts`

## Strategy card

A position where the reader picks one of four plans, then the reason it is the best one. It names its plans by their id in the catalogue of plans. Each plan also carries its starting move, which `check:training` scores and which the board draws only once the card is answered.

Lives in: `content/training/strategy.json`, `site/src/training/content/strategy-cards.core.ts`

## Streak

The run of consecutive calendar days that reached the daily goal, ending today or yesterday. The screens call it the flame.

Lives in: `site/src/review/streak.core.ts`

## Theme

The one idea a puzzle teaches, named after its Lichess tag and explained in one
sentence after the answer.

Lives in: `site/src/training/puzzles/puzzle-document.core.ts`

## Training card

One question of a skill, with one or more steps. It carries its own board, text and rating, and its id begins with its kind.

Lives in: `site/src/training/training-card.types.ts`

## Training rating

The Elo of a skill or an opening, replayed from the first answer of each card on each day.

Lives in: `site/src/ratings/training-rating.core.ts`

## Training session

A short run of cards of one skill. Each card stores one review event, at its first full answer, and a missed card is asked once more at the end.

Lives in: `site/src/training/training-machine.utils.ts`

## Variation

A named group of lines inside one opening, such as the Classical Variation.

Lives in: `site/src/openings/types.ts`, built by `scripts/build-openings.ts`

Not to be confused with: a line, which is one move sequence inside a variation.
A picker column shows variations; the column beside it shows the lines of one.

## Written content

The five files a person writes for the training: the catalogue of plans, strategy, position types, words and endgame lessons. It ships with the site, so it opens offline.

Lives in: `content/training/`, `site/src/training/content/`, checked by `scripts/training/`

## Words we do not use

- **family** for a top-level entry. The entry is an **opening**. The word
  survives only in the build script's `FAMILIES` list, which is the name of its
  input rather than of the thing it produces.
- **repertoire**, **course**, **chapter**. The book is the **openings dataset**,
  and its three levels are **opening**, **variation** and **line**.
- **node**, **branch**, **tree** as domain nouns. The things are **lines** and
  **book moves**.
- **engine**, **bot**, **AI**. The reply is the **auto opponent**, and it is a
  pick among the book moves weighted by the deck's lines. The program that checks the decks
  is named by its own name, **Stockfish**, and identifiers say `stockfish`.
- **eval**, **score** for the number on the evaluation bar. It is an
  **evaluation**, spelt in full in identifiers. `score` stays the word of the
  UCI lines Stockfish prints.
- **quiz**, **exercise**, **test** for a card.
- **game** as a stored entity. A game on a deck page lives in the machine's
  current run.
- **wrong move**, **mistake**, **error** for a move the book does not know. The
  position is **out of book**.
- **open deck** for Explore. A deck is the set of cards a reader reviews, so the
  tab stays **Explore**, and the deck it feeds is the **personal deck**.
- **colour** for the side. The two values are **white** and **black**, and the
  field is `side`. `color` in the codebase is a board theme's palette entry.
- **algebraic notation** unqualified. Say **SAN** for the readable form and
  **UCI** for the four-character form the machines speak; those are the two
  field suffixes, `movesSan` and `movesUci`.
- **position** for a stored value. A position on the board is a **FEN** string,
  and the stored name of one is a **position key**.
- **wrong**, **correct**, **score**, **grade** for a review. A review has an
  **outcome**, `recalled` or `missed`.
- **repertoire** for a set of lines. The set is a **deck**.
- **flashcard**. The unit is a **card**. A **puzzle** is only the Lichess problem
  a card is built from.
- **French** in identifiers. The application's name is French and the interface
  ships `fr.json`; the code is English.
