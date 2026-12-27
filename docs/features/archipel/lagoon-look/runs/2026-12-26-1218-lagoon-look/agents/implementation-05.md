---
status: done
summary: The buttons, panels, sheets, cards and digits of archipel now carry the Lagoon look, and every robot shows its round face in the colour of its seat.
artifacts:
  - apps/archipel/site/src/styles/tokens.css
  - apps/archipel/site/src/components/atoms/RobotFace.tsx
  - apps/archipel/site/src/components/molecules/SeatFace.tsx
  - apps/archipel/site/src/components/atoms/raised-button.variants.ts
  - apps/archipel/site/src/components/atoms/card-face.variants.ts
  - apps/archipel/site/src/components/lagoon-look.test.ts
  - apps/archipel/site/src/lib/text-room.utils.ts
  - apps/archipel/CREDITS.md
---

The main action is yellow, the destructive one red, the others white. Paytone One writes the titles, the buttons and every digit. Oxanium writes the running clocks. Figtree writes the rest.

Measured on this tree:

- The changed core tests and the 130 browser tests pass, the site builds, and no mutant of the changed files survives.
- The dark ink reads at 13.4 to 1 on white and 8.7 to 1 on yellow. White reads at 5.1 to 1 on the red.
- Home, new game, seats, account, groups, history, settings, join, rules, lobby, robots, game with its sheets, victory, summary, statistics and replay were looked at at 375 px. The first seven and the game were looked at at 1280 px too. The page check printed nothing.
- A Rush game with cities was played to its running clock, which the browser drew in Oxanium.

Not looked at:

- The sheet where a player steals a card, the return after an absence and the page of a group. Tests cover the first two.

Choices the plan did not make:

- A picked option, tab or level is dark ink with white text, so yellow marks the main action and a selected or active thing by its ring.
- `SeatFace` draws a robot by its face and a player by a disc. The victory, the steal sheet, the invitation and the resume card use it, which the plan did not list.
- The invitation no longer shows the level of a robot. The lobby still does, beside its name.
- A row is white and raised on the sea, pale and flat inside a white panel (`panel-row`).
- Fraunces left the dependencies here and not in slice 12, because nothing reads it any more.
- The old colour names stay as aliases of the new ones until slice 12.

One browser test changed. It found the counts of the hand by the class of their colour, and now finds them by `data-count-badge`.

What the next slices find:

- The names of the opponents on a phone, their dimmed colours and the dice with a dark edge are still the old layout. Slice 7 rebuilds that row and strip.
- The home screen keeps its small logo and its square tiles until slice 6.
- The hand keeps a soft yellow glow on the player's turn, which the mockups do not have.
