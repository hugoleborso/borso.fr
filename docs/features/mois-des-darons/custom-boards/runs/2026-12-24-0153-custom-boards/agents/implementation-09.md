---
status: done
summary: All eight findings of technical validation run 1 are fixed, none dismissed, and the mutation gate passes at 100 over the 71 changed files.
artifacts:
  - apps/mois-des-darons/site/src/lib/queries/boards.queries.ts
  - apps/mois-des-darons/site/src/lib/queries/board-cache.core.ts
  - apps/mois-des-darons/site/src/lib/queries/boards.queries.test.tsx
  - apps/mois-des-darons/site/src/lib/board-data/board-slider.core.ts
  - apps/mois-des-darons/site/src/components/organisms/ComponentEditor.tsx
  - apps/mois-des-darons/site/src/components/organisms/BoardView.tsx
  - apps/mois-des-darons/site/src/components/organisms/draft-saving.hook.ts
  - apps/mois-des-darons/site/src/components/organisms/draft-saving.hook.test.tsx
  - apps/mois-des-darons/site/src/components/organisms/tile-slider.hook.test.tsx
  - apps/mois-des-darons/site/src/lib/board-data/board-data.hook.test.tsx
  - apps/mois-des-darons/site/src/lib/board-data/board-wording.hook.test.tsx
  - apps/mois-des-darons/api/src/__test/test-seed-boards.core.test.ts
  - apps/mois-des-darons/api/src/boards/boards.controller.test.ts
  - apps/mois-des-darons/api/src/boards/INVARIANTS.md
  - apps/mois-des-darons/domain/INVARIANTS.md
  - apps/mois-des-darons/site/src/lib/board-data/INVARIANTS.md
  - docs/features/mois-des-darons/custom-boards/spec/spec.md
next:
  kind: validate
---

- C03: `scripts/mutate-changed.sh d011c159dc7596bdd6089b76f130405c1621071c apps/mois-des-darons` exits 0, score 100. The four hooks have a sibling test. Three dependency lists of `useCallback` carry a `Stryker disable` as equivalent mutants, one in `slider-play.hook.ts` and two in `draft-saving.hook.ts`.
- B03, B04, B05: the rules are split so that each names one test that asserts it. The sentence saying that a filter never keeps a pseudo now names a composer test, which covers friends and not task titles.
- B06: a slider goes back to its last position, still, when its dimension or the values kept of it change. It holds in the settings and on an opened board. One delegated row joins the spec.
- B07: an unsaved draft remembers what the server holds across the saves still on their way. While a second save waits, the list also keeps it on screen when the first one is stored.
- B08: creating a board cancels a list read in flight, as the other writes do.
- E04: two proposals sent while the board row is held leave one copy waiting.

The tests of B06, B07 and B08 were run against the old code and failed there. E04 was not run against code without the lock.

Measured: the core run of the pre-push gate passes, 125 files, 1062 tests, 100% coverage. The changed back-end tests pass, 2 files, 26 tests. Type check, oxlint and oxfmt pass on the changed files. No browser was opened, because no style or layout changed.
