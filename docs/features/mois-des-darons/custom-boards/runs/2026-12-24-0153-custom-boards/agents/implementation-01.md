---
status: done
summary: The API stores, lists, proposes, decides and deletes boards, with one rule for who sees what and every race held by the board row.
artifacts:
  - apps/mois-des-darons/api/src/boards/
  - apps/mois-des-darons/domain/board.types.ts
  - apps/mois-des-darons/domain/board-rules.core.ts
  - apps/mois-des-darons/domain/board-layout.core.ts
  - apps/mois-des-darons/api/src/database/migrations/0005_boards.sql
  - docs/features/mois-des-darons/custom-boards/spec/spec.md
---

Measured on this slice: `test:core --changed` 417 tests passed, `test:e2e --changed` 215 passed, and the three pure files keep no surviving mutant.

What the next slices build on:

- `POST /api/board-versions/:id/decision` answers `{ board: null }` when an admin refuses a board never published. The cache removes the board then. The spec says so in a new delegated row.
- A component identifier is a UUID, unique in its board. The API trims names, titles and texts.
- A filter holds only the values of its dimension, each once, at least one. A dimension with no value kept has no filter entry.
- `test/board-content-utils.ts` builds one component of each kind and touches no database. `test/board-utils.ts` asks the routes.
- The seed erases the boards already, because it empties every table of the schema. Slice 2 adds the seeded ones.

Every delegated row this slice reads was challenged and kept. A save by a stranger stays a 404, the last save wins, and a stored board is one checked text.
