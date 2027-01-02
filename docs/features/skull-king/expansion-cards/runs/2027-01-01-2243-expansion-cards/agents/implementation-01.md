---
status: done
summary: The domain, database, game view, labels and cards know the expansion, and no game can turn it on yet.
artifacts:
  - apps/skull-king/domain/scoring.core.ts
  - apps/skull-king/domain/round.core.ts
  - apps/skull-king/api/src/database/migrations/0010_expansion_cards.sql
  - apps/skull-king/api/src/games/game-view.core.ts
  - apps/skull-king/site/src/components/molecules/BonusStrip.tsx
  - apps/skull-king/site/public/cards/
next:
  kind: validate
---

Notes for the next slices:

- `selectMaximumBonusCount(kind, false)` is 0 for the four new kinds. The
  request schema reads it, so until slice 2 the API takes a count of 0 for them
  and refuses any other, in every game. A seventh pirate is refused too.
- The site still sends every count of a bonus write, the four zeros included.
  It lands today, checked in a browser.
- Creation and rematch leave `has_expansion` null. Slice 2 writes it.
- `table.fixture.ts` builds its full counts without the expansion. Slice 6 adds
  the choice.
- The badge of a lit 7 reads `+-5` until slice 4.

Checked: 748 core tests and 85 API tests on the changed files, type check, lint,
build, and `pnpm screens` with no defect on 21 screens. On a local game turned to
the expansion in the database, the ten cards fill two rows of five at 375 px and
the total is right.
