---
status: done
summary: A player who comes back reads what the robot did with the seat, one turn by its dice and cards, several turns by the cards received and stolen, the pieces built and the points.
artifacts:
  - apps/archipel/domain/views/absence-summary.core.ts
  - apps/archipel/domain/views/live-message.types.ts
  - apps/archipel/domain/views/INVARIANTS.md
  - apps/archipel/api/src/games/absence-reading.service.ts
  - apps/archipel/site/src/components/organisms/AbsenceSheet.tsx
  - apps/archipel/site/src/components/organisms/GameScreenSheets.tsx
  - apps/archipel/site/src/lib/absence-sheet.core.ts
  - apps/archipel/VOCABULARY.md
---

A player who comes back knows what changed without opening the log. The answer of a game and the pushed view carry `absence`, which is null for every reader but the seat a robot holds. An older page ignores it, and an older API without it gives the panel its title and its button alone.

Measured on this tree:

- 1,667 changed core tests pass, with the coverage gate at 100 %. 150 e2e tests and 155 browser tests pass. The mutation run left no survivor (823 killed). The site builds.
- A real game of two seats was played at 375x667. One player left, the robot took the seat and played five turns, and the player came back to « A bot played 5 turns for you » with its cards, a stolen card, its pieces and its points. The other seat read null. One press gave the seat back. The panel was also seen live at 667x375, and a screenshot was taken at 1280x720.
- The one-turn panel, the empty absence and a full cities game were seen in mocked scenes only, at 375, 390, 320, 667 and 1280 px wide.

What the player sees change:

- The panel no longer shows the time away, the last log lines or the log button, as in the mockups. The log is one press away once the seat is taken back.
- « Reçu » also counts the cards chosen on a gold field or from an aqueduct, because a roll gave them.
- « Construit » counts what « Construire » places, and city improvements. A development card bought is not counted.
- An absence that starts before the first settlements counts those the robot placed.

Choices the plan did not make:

- The summary is folded again from the records at each read and push, for a held seat only. No measure was made of its cost on a long game.
- When the records no longer fold, the game still answers, the panel still gives the seat back, and the failure is reported with `game.is_absence_unreadable` on the wide event.
- A robot that has not rolled yet shows the panel of one turn without dice.
- On a sideways phone the button stands beside the title, because a full cities game pushed it out of the window.

Known limit:

- At 320x568 the panel scrolls by 21 px when all eight kinds of cards were both received and stolen and six kinds of pieces were built twelve times each. A cities and sea game with eight kinds received, three stolen and seven kinds built fits there.

Fixed on the way:

- `outside-game-surfaces.test.ts` failed since f75c3565e, because the titled sheet drew a `<header>`. That test reads the components from disk, so `vitest run --changed` never selected it in the slices after. The last slice should run the whole core suite.

What the next slice finds:

- A seat taken over by the turn timer is given back by the server at the end of that turn, as before. Its panel shows only until then.
- The `deep` dimming, `useElapsed`, `TimeSince` and `away-entries.core.ts` are already gone.
