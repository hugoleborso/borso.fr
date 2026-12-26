---
status: done
summary: One row under the board now holds the log button and one yellow button with its words, the log gives each player his face and name, and an offer of a rush sits just above that row.
artifacts:
  - apps/archipel/site/src/components/organisms/GameActionRow.tsx
  - apps/archipel/site/src/components/organisms/LogButton.tsx
  - apps/archipel/site/src/components/molecules/MainActionButton.tsx
  - apps/archipel/site/src/components/molecules/LogLine.tsx
  - apps/archipel/site/src/components/molecules/LogCards.tsx
  - apps/archipel/site/src/components/organisms/rush/RushOfferBar.tsx
  - apps/archipel/site/src/lib/log-button.core.ts
  - apps/archipel/site/src/lib/log-line.core.ts
  - apps/archipel/site/src/lib/log-words.hook.ts
  - apps/archipel/VOCABULARY.md
---

A player reads the next move in words on one yellow button: « Lancer », « Finir le tour », « Passer », or « Fini 1/4 » in a rush. The round button on the corner of the board is gone. On a phone the log button is round while he acts, and wide with the latest line while he waits. A refusal always gets its whole sentence there.

Measured on this tree:

- 1,319 changed core tests pass, with the coverage gate. 139 browser tests pass. The mutation run left no survivor. The site builds.
- A new solo game was played in English at 375x667 from the setup to the turn of a robot, then seen at 1280x720. The page check printed nothing.
- Mocked scenes were looked at against the mockups at 375x667 and 1280x800: own turn, another turn, a roll with gains, a rush with an offer, a vote cast, both setups, a draft, a counter-offer, a refusal, six seats and cities.
- The browser test of the log line now rolls for another seat, because the own turn has a round button. No line is cut on any of its ten rolls.

What the player sees change beyond the mockup:

- While he waits there is no yellow button. The hourglass is gone.
- During a refusal on a phone, the yellow button keeps its icon alone and the bank button of a draft hides, so the sentence fits.
- The badge of a spectator moved from the bottom right of the board to the bottom left.
- The own seat is « Moi » in the log, as in the seats of a wide table.

Choices the plan did not make:

- The setup steps and the buttons of a draft moved into the row of actions. The build tiles stay under the hand until slice 9, and their room stays empty when they are not shown, so the board never moves.
- One or two cards of a kind are drawn one by one. From three, one card carries the count.
- A log line on a phone with more than three cards uses smaller ones, so it stays in the button.
- In the open log a long name keeps its whole length and the cards go under it. The mockup cuts it.

What the next slices find:

- On a wide table the row of actions stands above the build tiles, so the board is 66 px shorter than before. Slice 9 gives that room back when the tiles move behind « Construire ». The wide frames of the board tests were read again in the app, and must be read again then.
- `CONTROL_KEEP_OUT_PIXELS` has no `action` box any more, on both sizes.
- Slice 10 finds the buttons of a draft in `DraftBand`, in `GameActionRow.tsx`. The bank button is white there, so the yellow stays on the one that sends.
- `SeatTile` still draws its own face beside `SeatFace`, which can now hold the same bust.
