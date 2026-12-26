# Replay a blunder without seeing the answer first

Tier 1, one application, no table, no dependency.

## Who it is for and what changes

The operator, when he replays the blunders of his games. He has to find the better move himself, and a blunder no longer pays half a day. He wrote on 2026-12-25: « Replay my blunder est trop simple car il montre déjà le bon coup et fait gagner trop de points ».

## Evidence

Read on 2026-12-25 in the code.

- The page of a game draws an arrow for the better move and writes « Tu as joué X. Mieux : Y » on each blunder, above the button *Rejouer mes gaffes* (`GamePage.tsx`, `listBlunderViews`). He has read the answers when the replay starts.
- A blunder found pays 20 points, up to 40 with the difficulty bonus. A game whose blunders are all replayed pays 30 more (`points.core.ts`). One blunder alone in its game pays 50 points of a goal of 100.

## Operator decision, 2026-12-25

A blunder found pays 10 points, 20 at most with the difficulty bonus, and finishing the blunders of a game pays nothing more. He chose it over 15 points without a bonus, and over 10 points with a bonus of 10.

## Behaviours

1. On the page of a game, a blunder that waits to be replayed shows the move he played and no better move, neither as an arrow nor as text. The two buttons still jump from blunder to blunder.
2. Once he has answered that blunder in a session, right or wrong, or asked to see it, the page shows its better move as today, with the arrow and the text.
3. A blunder that is never asked, because he played it with almost no time left, shows its better move as today.
4. No other screen names the better move of a blunder before its answer.
5. From the day the change ships, a blunder found pays 10 points before the difficulty bonus and 20 at most. A game whose blunders are all replayed pays nothing.
6. The points of the days before stay what they were, and so do the flame of those days and the total. An answer given before that day and synced later pays by the rule of its own day.
7. A game replayed to the end keeps its badge in the list, and the mission *Rejoue tes gaffes* keeps its number of cards.

## Data shape

- The points of a kind of card become a rule with the first day it applies. The day of the change is one constant, 2026-12-27, set again before the merge if the merge comes later.
- Whether a blunder was answered is read from the review log. Nothing is stored.

## Out of scope

- The points of the other kinds of cards.
- Which blunders are asked, and when they come back.
