---
status: done
summary: Every seat now stands in one row above the board, the seat being played opens with its name in a yellow ring, and one strip over the board holds the menu, the clock, the reactions and the dice.
artifacts:
  - apps/archipel/site/src/components/organisms/SeatStrip.tsx
  - apps/archipel/site/src/components/organisms/BoardTopStrip.tsx
  - apps/archipel/site/src/components/molecules/SeatTile.tsx
  - apps/archipel/site/src/components/molecules/TurnClock.tsx
  - apps/archipel/site/src/lib/seat-strip.core.ts
  - apps/archipel/site/src/components/organisms/board-opening.core.ts
  - apps/archipel/site/src/lib/board/port-strain.core.ts
  - apps/archipel/VOCABULARY.md
---

A player sees at the top of the screen whose turn it is, the points and cards of everyone, and the time left. The own tile left the row of actions and is now a seat like the others, so the panel of an opponent, the own tile and the turn arrow are gone.

Measured on this tree:

- 1,405 changed core tests pass, with every line and branch of the pure files covered. 139 browser tests pass, where the base had 130. The mutation run left no survivor out of 728. The site builds.
- A new solo game was opened in English at 375x667 and 1280x720. The page check printed nothing. The mocked scenes (own turn, another turn, rush, six seats, offer) were compared with the mockups at 375x667 and 1280x800.
- The browser tests hold each row of 4, 5 and 6 seats whole with counts of two digits, whoever plays, at the four window sizes. One name has 23 letters.
- Each button of the strip answers over 43 px across and down.

What the player no longer sees in the row, because the mockup leaves only the colour, the points and the cards:

- The awards of a seat. They stay in the detail of the seat, in the own sheet and in the spoken label.
- The turn arrow, and the dimming of the seats that wait.

Choices the plan did not make:

- An offer floats under the strip, so it never hides the clock or the dice.
- The shared clock of a rush shows a pause while it is stopped.
- With six seats on a phone, the name of an open opponent goes under its counts.
- A spectator still gets no clock, as before. The spec does not say.

The board opens clear of the wider strip, which cost some size on crowded phones. The smallest opening went from 0.85 to 0.66 of the whole board, by finer steps. The board takes the largest step that hides nothing. On the six-seat cities board at 375x667 the tiles look smaller than before, which was seen and not measured.

Two rules of the ports changed with it:

- A port that has no room for its sign inside the frame counts as hidden, like one under a button.
- Leaving its own sea tile costs a port five times more, on the maps with sea. A crowded port used to jump over the land beside it.

The frames the board tests used were 7 to 8 px smaller than the ones the app gives. They were read again. The old opening left ports on land at the real 367x250, so that defect was there before. The tolerances of the check did not move.

A test of the wide table left a timer running, which could fail a whole run after every test had passed. It now uses fake timers.

What the next slices find:

- The corner button still has its old size and place. `CONTROL_KEEP_OUT_PIXELS.action` holds it, and slice 8 must follow it when it moves the button.
- The dice in a log line are still the dark ones.
- The panel of an own draft starts under the strip, where the mockup covers it. Slice 10 rebuilds that panel.
- The spectator frames of the board tests (367x547, and 367x511 with cities) are an estimate from the new height of the row, not read in the app.
