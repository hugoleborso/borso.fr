# Name every opening of a played game

Tier 1, one application, no table and no dependency.

## Why

The operator reads the opening of each imported game and a rating per opening. The app knew 20 openings, so a game that left them kept the last name it had matched. A Grünfeld read "King's Indian Defense" and a Slav "Queen's Gambit" (reproduced on 2026-12-22), and their results counted in the wrong rating. He answered « Name every opening » on 2026-12-22.

## Data shape

`site/src/openings/untrained-openings.json`, written by `scripts/build-openings.ts` from the Lichess list the app already uses:

`{ id, name, variations: [{ lines: [{ name, movesUci }] }] }[]`

It holds each Lichess line outside the 20 trained openings. An opening is the part of the Lichess name before the first colon or comma. The file is 23 kB compressed (measured with `gzip`).

## Behaviours

1. **Games.** The list and the page of a game name any opening Lichess lists. 1. d4 Nf6 2. c4 g6 3. Nc3 d5 is the Grünfeld Defense, 1. d4 d5 2. c4 c6 the Slav Defense.
2. **Ratings.** Progress shows one row per opening, with its own rating, so Grünfeld games leave the King's Indian row. The coach's advice reads the same names.
3. **Names already right stay the same.** A position one of the 20 openings names keeps that name.
4. **Every first move has a name.** A standard game no longer falls under "Other openings".
5. **Offline.** The names are part of the installed app. Games are named with no network after one visit.
6. **Not loaded until needed.** The file is a separate download, asked for when a screen names a game or an opening card. When it cannot load, the screens open with the names of the 20 trained openings and the failure reaches Sentry.
7. **The whole name.** The page of a game shows the opening, such as "English Opening", on one line above the board. The full name with its variation is under the move arrows, on as many lines as it needs, when it says more than the opening. So a long name never moves the board or the arrows. At 375 × 667 the arrows stay clear of the button bar, and the bar is gone when it holds no button. The list keeps one line per name, cut with an ellipsis.

## Edge cases

- A game that leaves every known line keeps its last name, as before.
- A position reached in another order of moves gets the same name.
- "Accepted" and "Declined" stay openings of their own, such as the Benko Gambit Accepted, as for the Queen's Gambit today.

## Out of scope

- The Openings skill, the decks, the blindfold cards and Explore keep the 20 openings.
- Translating the names. They are Lichess's English names, as today.
- Refreshing `openings.json`. The Lichess list at the pinned commit differs from the shipped file by a few dozen lines, and taking them would change what the reader trains.
