---
status: done
summary: An author composes their board from the nine types, sets, moves and removes its components, and every change saves itself.
artifacts:
  - apps/mois-des-darons/site/src/components/organisms/BoardComposer.tsx
  - apps/mois-des-darons/site/src/components/organisms/ComponentEditor.tsx
  - apps/mois-des-darons/site/src/components/organisms/ComposedTile.tsx
  - apps/mois-des-darons/site/src/components/organisms/board-draft.core.ts
  - apps/mois-des-darons/site/src/components/organisms/component-wishes.core.ts
  - apps/mois-des-darons/site/src/components/organisms/board-moves.core.ts
  - apps/mois-des-darons/site/src/components/organisms/component-editor.core.ts
  - apps/mois-des-darons/site/src/components/organisms/component-filters.core.ts
  - apps/mois-des-darons/site/src/components/organisms/draft-saving.hook.ts
  - apps/mois-des-darons/site/src/components/organisms/BoardComposer.test.tsx
  - apps/mois-des-darons/site/src/lib/queries/boards.queries.ts
  - apps/mois-des-darons/site/src/lib/wide-screen.hook.ts
  - apps/mois-des-darons/site/src/routes/BoardsPage.tsx
  - apps/mois-des-darons/domain/board-rules.core.ts
  - apps/mois-des-darons/VOCABULARY.md
  - docs/features/mois-des-darons/custom-boards/spec/spec.md
  - docs/features/mois-des-darons/custom-boards/plan/plan.md
---

Measured on this slice: `test:core --changed` 453 tests passed and `test:e2e --changed` 207 passed. Mutation left no survivor on the changed pure files. The saving hook and `useIsWideScreen` are outside the mutation config. Site build 866.19 kB, 273.21 kB compressed, against 836.74 and 264.28 after slice 6.

Opened in the browser at 375 by 667 and 1280 by 720, on 24 January and in December, with the seeded draft and a full board written for it. The page is exactly the size of the screen each time, and every button, list and field measured is at least 44 px. The editor also held at 375 by 560.

With `scripts/phone.sh` at 375 px: an arrow moved a component, a tap on a drawing opened its settings, a tap changed its type, and a sideways swipe turned the 3D bars and opened nothing. The browser is an emulated phone. No real phone was used.

A failed save was provoked in the browser. The draft stayed, survived leaving the board, and the retry saved it.

Known limit: when two saves in a row fail, the list can show the name of the first one until it is read again. The composer itself shows the last.

What slice 8 builds on:

- `BoardComposer` shows `Ma version` and `BoardView` everything else, chosen by `canCompose`. Neither has a bar under the grid yet.
- `useDraftSaving` sends what is waiting when the composer leaves the page. Proposing must send it first, and wait: proposing shares the need for the mutation scope `board <id>`.
- `ConfirmSheet` is ready for deleting a board.

Sixteen delegated rows join the spec, from adding a component to `Ma version` once the month is over.
