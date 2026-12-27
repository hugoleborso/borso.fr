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

## Success

| Figure | Today | Target |
| --- | --- | --- |
| Bot moves under 1.5 s after the one before, outside the entries of behaviour 4, over the bot games of a week | unknown in production, 178 of 210 when the old defect is planted on `main` | 0 |

## Out of scope

- The time a phone takes to draw a move. A phone that reconnects receives every
  move it missed at once.
- A late wake that writes a bot's answer and the trade of the expired offer
  together.
- Any screen.
