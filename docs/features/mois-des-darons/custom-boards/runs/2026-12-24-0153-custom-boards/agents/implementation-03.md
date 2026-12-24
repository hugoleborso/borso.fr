---
status: done
summary: A board opens on its texts, numbers and lights, fits the screen without a scroll, and switches between its versions.
artifacts:
  - apps/mois-des-darons/site/src/components/organisms/BoardView.tsx
  - apps/mois-des-darons/site/src/components/organisms/BoardTile.tsx
  - apps/mois-des-darons/site/src/components/organisms/BoardDrawing.tsx
  - apps/mois-des-darons/site/src/components/organisms/board-faces.core.ts
  - apps/mois-des-darons/site/src/components/atoms/BoardGrid.tsx
  - apps/mois-des-darons/site/src/lib/board-data/INVARIANTS.md
  - apps/mois-des-darons/site/src/lib/text-fit.adapter.ts
  - apps/mois-des-darons/test/boards-match-ranking.test.ts
  - docs/features/mois-des-darons/custom-boards/spec/spec.md
---

Measured on this slice: `test:core --changed` 266 tests passed, `test:e2e --changed` 38 passed. The unit tests of `board-data` also pass under `TZ=America/New_York`. Site build 787.91 kB, 247.13 kB compressed, against 769.59 and 241.43 on the base.

Opened in the browser at 375 by 667 and 1280 by 720, on 24 January and in December, with the seeded boards and one written at the length bounds, and on a phone with the install band open. The page is exactly the height and width of the screen each time. The drawing area of one light overflowed its own box with the band open, at the longest title and texts together, and stayed inside its tile on the screenshot.

What the next slices build on:

- `BoardDrawing.tsx` holds one table from a kind to its drawing. The six other kinds point at `EmptyPlot` there. A drawing receives its component and the `BoardData`, and fills a box placed absolutely.
- A `BoardFact` is keyed by dimension, so filtering is `fact[dimension]`. `board-dimensions.core.ts` was not created: nothing calls the axis of a dimension before slice 4, and the names of values live in `board-wording.core.ts`.
- A slider is not read yet, so a number or a light with one counts the whole month until slice 4 adds `board-slider.core.ts`. No seeded number or light has one.
- `fitText` writes the largest size that fits, from 12 px. It marks `data-cramped` when even 12 px overflows, and the look decides what to do.
- `BoardGrid.tsx` is an atom, not a molecule as the plan says, because it composes no component.
- A board with no component opens on an empty page until slice 7 adds its `+` cells.
- `test/board-data-utils.ts` builds facts and data for the tests of the charts.

Five delegated rows join the spec: rounding the goal down, the look of a light, the title of a component left empty, the version a board opens on and the size of a text. The rows on computing in the browser, `Sans objectif`, the value a light compares and the switch of versions were challenged and kept.
