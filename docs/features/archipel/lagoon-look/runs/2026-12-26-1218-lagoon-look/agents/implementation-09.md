---
status: done
summary: « Construire » now opens the pieces with their prices, a missing card as an empty outline, in a sheet on a phone and over the log on a wide table, and the board gets the height of the old tiles back.
artifacts:
  - apps/archipel/site/src/components/organisms/BuildPanel.tsx
  - apps/archipel/site/src/components/organisms/cities/ImprovementRow.tsx
  - apps/archipel/site/src/components/organisms/GameActionRow.tsx
  - apps/archipel/site/src/components/molecules/BuildButton.tsx
  - apps/archipel/site/src/components/molecules/BuildRow.tsx
  - apps/archipel/site/src/components/atoms/PriceCard.tsx
  - apps/archipel/site/src/lib/build-access.core.ts
  - apps/archipel/site/src/lib/missing-cards.core.ts
  - apps/archipel/VOCABULARY.md
---

A player sees at a glance which cards a piece still asks for. « Construire » opens one row per piece, with the improvements of a cities game over them and the cost of their next level. The board stays still under it. Pressing a spot of the board still works without it.

Measured on this tree:

- 2,386 changed core tests pass, with the coverage gate. 149 e2e tests and 145 browser tests pass. The mutation run left no survivor. The site builds.
- A new solo game was played in English at 375x667 from the setup to the first own turn, then seen at 1280x720. A road was built from the panel, its count went from 13 to 12, and its spent card became an outline. The page does not scroll at either size, and the page check printed nothing.
- Mocked scenes were looked at against the mockups at 375, 360, 320, 1024 and 1280 px wide, and at 667x375: own turn, the panel in base and cities, tracks at their top, a chosen piece, another turn, a plan, a rush, a refusal, a draft and six seats.

What the player sees change beyond the mockup:

- The count of pieces left stays, in soft digits beside the name. The mockups do not draw it.
- « Construire » turns dark and takes the name of the piece while one is chosen.
- « Carte de développement » is now « Carte » in the panel and on its confirmation.
- A piece the server gives for free shows no price.
- During a refusal on a phone « Construire » hides, so the sentence fits. The own seat still leads to the pieces.
- At 320 px « Construire » shows its hammer alone.

Choices the plan did not make:

- `build-access.core.ts` decides where the panel opens from. It is the row of actions while the player acts, and the sheet of the own seat while the latest line fills that row. While a plan is being placed, a round button stands beside the latest line.
- On a wide table the row of actions moved beside the hand.
- The panel closes once a row is pressed. Pressing the chosen row again drops the choice.

What the next slices find:

- The frames of `board-opening.test-utils.ts` were read again in the app. The board of a 375x667 phone is 483 px high in a base game, against 419 before, and 626 px at 1280x720, against 566. A slice that changes the height of the hand or of the row of actions must read them again.
- With six seats at 1024x768 in a cities game, the panel is taller than the log and covers the counts of the bank while it is open.
- `SheetPanel` takes `isTitled`, which writes its title beside a close button.
- `GameScreen.tsx` is at the 300 lines the lint allows. Slice 10 has to move something out before it adds a line.
