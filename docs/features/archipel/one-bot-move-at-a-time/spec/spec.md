# Archipel plays one bot move at a time

## Goal

A player reads each move of a bot before the next one. The operator asked for
it on 2026-12-24, because the bots played a whole turn in under a second.

Commit `806a33221` dated the next move of a bot a rest after the last one, and
left one case open. A bot whose offer expired on a silent player played the
rest of its turn at once. On `main` at `8ea69dfb2` one request wrote
`place-road`, `place-road` and `end-turn` 0 ms apart (measured on the API with a
local Postgres). The analysis is in
`docs/dantotsus/the-bot-turn-that-arrived-all-at-once.md`.

This spec was written after the code, for the pull request.

## Behaviours

1. The record of a bot's move is refused until the last move has rested, 1.5 s
   after a move and 2.5 s after a roll or between two turns, whichever code asks
   for it. A seat taken back is not a move, so it changes no rest. A seat taken
   over by its bot counts as a move.
2. A bot whose offer expired on a silent player plays one move, then rests like
   any other.
3. Three clients that wake the server at the same moment get one bot move.
4. Three entries need no rest: the answer to a question another bot just
   answered, the close of the bot's own expired offer, and a steal with one
   victim. A bot due for one of them cannot play another move with it.
5. In a live rush the rest runs from the last bot move or the last event of the
   clock, a roll above all, so a fast player never starves the bots.
6. A refused move leaves the game as it was, and the wide event of the request
   counts it in `play.bot_moves_too_soon`.
7. The wide event of a request lists in `play.records` each record it wrote, as
   its moment, who played it and what was played.

## Success

| Figure | Today | Target |
| --- | --- | --- |
| Bot moves under 1.5 s after the one before, outside the entries of behaviour 4, over the bot games of a week | unknown in production, 178 of 210 when the old defect is planted on `main` | 0 |

Read it in the log group `/aws/lambda/archipel-prod-api`, from `play.records` and
`game.map_seed`. Compare the moments of the records of one game. A `steal`, an
`answer-trade`, a `confirm-trade` or a `withdraw-trade` can be one of the entries
of behaviour 4. Any other bot record under 1.5 s after the last move is a miss.

Read the figure per `service.version`, because a release changes the pace. Over the
seven days before the merge, 55 of 59 wakes that played a bot wrote several records
on the release before `806a33221`, up to 12. After it, 9 of 66 did, up to 3 (measured
in that log group). Which of the 9 were exempt is unknown, because `play.records` did
not exist yet.

## Out of scope

- The time a phone takes to draw a move. A phone that reconnects receives every
  move it missed at once.
- A late wake that writes a bot's answer and the trade of the expired offer
  together.
- Any screen.
