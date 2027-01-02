---
status: done
summary: The API creates an expansion game, keeps it on a rematch, refuses what the game does not allow, and refuses a card another phone changed first.
artifacts:
  - apps/skull-king/domain/round.core.ts
  - apps/skull-king/domain/game-error.core.ts
  - apps/skull-king/api/src/games/games.schema.ts
  - apps/skull-king/api/src/games/game-write.core.ts
  - apps/skull-king/api/src/games/games.service.ts
  - apps/skull-king/api/src/games/games.repository.ts
  - apps/skull-king/api/src/games/INVARIANTS.md
  - apps/skull-king/VOCABULARY.md
next:
  kind: validate
---

Notes for the next slices:

- The site cannot write a bonus until slice 4. It sends every count and no
  `seenBonuses`, so the API answers `value-out-of-range`.
- A kind of the expansion is refused in a game without it even at 0. Slice 4
  must send only the kind tapped.
- `canSeatAnother` in `roster.core.ts` reads `selectMaximumPlayers(false)`, so
  the home screen already seats up to 70. Slice 5 gives it the choice, and
  `rememberRegulars` still keeps 16.
- `createAGame(players, { hasExpansion })` in `test/game-utils.ts` creates
  either kind of game.
- `entry.changed` on the wide event is now written inside the transaction,
  because clearing depends on the game. A write to an unknown game no longer
  carries it.

Checked: 385 core tests with the coverage threshold met and 96 API tests on the
changed files, type check, lint and the vocabulary check. No screen was opened,
because this slice changes none.
