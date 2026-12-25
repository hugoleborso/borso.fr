---
status: done
summary: A board draws its shares, bars and lines, with names, values and colours that hold on a phone and while a slider moves.
artifacts:
  - apps/mois-des-darons/site/src/lib/board-data/board-series.core.ts
  - apps/mois-des-darons/site/src/lib/board-data/board-slider.core.ts
  - apps/mois-des-darons/site/src/lib/board-data/board-dimensions.core.ts
  - apps/mois-des-darons/site/src/lib/board-data/INVARIANTS.md
  - apps/mois-des-darons/site/src/components/organisms/BoardBars.tsx
  - apps/mois-des-darons/site/src/components/organisms/BoardLines.tsx
  - apps/mois-des-darons/site/src/components/organisms/BoardShares.tsx
  - apps/mois-des-darons/site/src/components/organisms/board-chart.core.ts
  - apps/mois-des-darons/site/src/components/molecules/ChartFrame.tsx
  - apps/mois-des-darons/site/src/components/atoms/chart-legend.utils.ts
  - apps/mois-des-darons/site/src/components/atoms/chart-labels.utils.ts
  - docs/features/mois-des-darons/custom-boards/spec/spec.md
---

Measured on this slice: `test:core --changed` 385 tests passed, `test:e2e --changed` 207 passed. The tests of `site/src/lib` also pass under `TZ=America/New_York`. Every changed pure file is at 100 % coverage. Mutation on the pure chart and board-data files left no survivor after the last tests. Site build 807.18 kB, 254.12 kB compressed, against 787.91 and 247.13 after slice 3.

Opened in the browser at 375 by 667 and 1280 by 720, on 24 January, with five boards written to stress the charts. The seeded boards were opened on the phone, on 24 January and in December. The page is exactly the height and width of the screen each time. A script compared the boxes of the texts of every drawing: none left its drawing and none overlapped another. Names cut in a legend end with an ellipsis, and the enlarged view of slice 6 owes them whole.

What the next slices build on:

- `ChartFrame.tsx` measures its box, places the legend and hands the drawing its size in real pixels. A new drawing gives it `drawPlot` and a `LegendRequest`.
- `chart-scale.utils.ts`, `chart-labels.utils.ts` and `chart-stack.utils.ts` hold the axis, the width of a text and the stacking. The width of a letter is a table measured in the browser on Archivo, because the geometry stays pure.
- `chart-drawing.test-utils.ts` asserts that texts stay inside a chart and never overlap, at the four sizes of the plan.
- Every drawing receives `position`. `BoardTile.tsx` gives the last one. Slice 6 replaces that constant with its state, and `listSliderPositions` lists the stops.
- `SeriesFrame` holds the categories, the colours and the top for the whole slider. Compute it once, then call `readSeries` at each position.
- `BoardData` has `days`, the January days begun. It is empty before January.
- Bubbles, heat and 3D bars still point at `EmptyPlot`. Once they draw, they owe `writeAbsence` for `Aucune réussite` and `Sans objectif`.

Eight delegated rows join the spec: the order of named bars, long names, the value on a bar, what a legend says, its order, parts worth nothing, the position a slider opens on, and a slider on its own axis. The plan's switch at 420 px and its slanted names were challenged and replaced.
