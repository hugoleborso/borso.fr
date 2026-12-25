---
status: done
summary: The seven failed rows of visual validation run 1 and its question on the enlarged light are fixed, and none is dismissed.
artifacts:
  - apps/mois-des-darons/site/src/components/atoms/bubbles-drawing.utils.ts
  - apps/mois-des-darons/site/src/components/atoms/chart-scale.utils.ts
  - apps/mois-des-darons/site/src/components/molecules/SliderBar.tsx
  - apps/mois-des-darons/api/src/boards/boards.service.ts
  - docs/features/mois-des-darons/custom-boards/spec/spec.md
next:
  kind: validate
---

| Row | Fix |
| --- | --- |
| 03 | A published board says `Publié` in the list. |
| 29 | An enlarged slider writes its position whole, and its bar keeps the height of the longest one. |
| 54 | Who has no part at a position leaves the legend and the table. Stacked bars had the same defect and follow. |
| 65 | A decision on a deleted board answers `board-version-decided`, status 409. |
| D1 | Under 150 px high the titles of the axes go beside the plot, and under 64 px the numbers go. The title of a wide component keeps one line in a low cell. |
| D2 | A scale ends at its highest value, in lines, bars and bubbles. |
| D3 | The names of the bubbles stay on one side of each axis. |
| Question | An enlarged light is centred and large. |

Measured: 1088 core tests pass with 100% coverage, 205 tests pass on Postgres, and no mutant survives in the six pure files of the charts.
Seen at 375 by 667 and 1280 by 720, on boards of two-line names, sliders and four components.
Row 65 was checked by the API test and the page test, not in a browser.

Left as it is: at 320 by 568, below the width the spec asks for, a low cell with a slider still flattens lines and bars.
