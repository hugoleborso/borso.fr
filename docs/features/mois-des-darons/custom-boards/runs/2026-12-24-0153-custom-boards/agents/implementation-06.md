---
status: done
summary: A board's slider moves and plays, and a touch on a component enlarges it with its values under or beside it.
artifacts:
  - apps/mois-des-darons/site/src/components/molecules/SliderBar.tsx
  - apps/mois-des-darons/site/src/components/molecules/slider-play.hook.ts
  - apps/mois-des-darons/site/src/components/molecules/ValuesTable.tsx
  - apps/mois-des-darons/site/src/components/organisms/BoardTile.tsx
  - apps/mois-des-darons/site/src/components/organisms/BoardComponentSheet.tsx
  - apps/mois-des-darons/site/src/components/organisms/BoardValues.tsx
  - apps/mois-des-darons/site/src/components/atoms/ChartCanvas.tsx
  - apps/mois-des-darons/site/src/components/atoms/SeriesSwatch.tsx
  - apps/mois-des-darons/site/src/components/atoms/series-focus.core.ts
  - apps/mois-des-darons/site/src/lib/board-data/board-values.core.ts
  - apps/mois-des-darons/site/src/lib/board-data/board-values.types.ts
  - apps/mois-des-darons/site/src/lib/board-data/board-slider.core.ts
  - apps/mois-des-darons/site/src/lib/board-data/INVARIANTS.md
  - apps/mois-des-darons/site/src/lib/shown-focus.adapter.ts
  - apps/mois-des-darons/VOCABULARY.md
  - docs/features/mois-des-darons/custom-boards/spec/spec.md
  - docs/features/mois-des-darons/custom-boards/plan/plan.md
---

Measured on this slice: `test:core --changed` 287 tests passed, with the coverage threshold met. Mutation on the slider, values, wording, measures, series, crossing, line and focus files left no survivor. Two mutants are disabled, in `lines-drawing.utils.ts` and `board-slider.core.ts`, each with its reason. No API or domain file changed, so `test:e2e` did not run. Site build 836.74 kB, 264.28 kB compressed, against 825.12 and 260.57 after slice 5.

Opened in the browser at 375 by 667 and 1280 by 720 with four boards written to stress the slice on 24 January, and with the seeded boards on 24 January and in December. The page is exactly the size of the screen each time.

Gate 7 of the plan, with `scripts/phone.sh` at 375 px: a sideways swipe turned the 3D bars and did not enlarge them, a tap enlarged them, a finger on the slider stopped the play and enlarged nothing, and a tap on a line opened its values. The browser is an emulated phone. No real phone was used.

Speed on the built site, processor slowed 4 times, at 375 px: from the move of the slider to the last change on the page, at most 77 ms, and 16 to 48 ms at the median depending on the chart. With the development build the slider itself blocked for up to 218 ms, before the drawing was moved behind `useDeferredValue`. The cost on a real old phone is unknown.

What slice 7 builds on:

- `BoardTile` holds the position of its slider. `BoardGrid` is keyed by version, so a switch of version resets it.
- A drawing given a `focus` drops its legend, because the table of values replaces it. Pass `null` for a preview.
- The whole tile enlarges through a click on an ancestor of the drawing. An editing mode must replace that click, not add a second one.
- `Sheet` has a `board` width that does not scroll by itself.

Seven delegated rows join the spec, from the rows of the table to the slider with one position.
