---
status: failed
summary: Visual validation run 2 is FAIL, with 50 rows PASS, 9 FAIL (31, 54, 88, D4, D5, D6, D7, D8, D9) and none UNVERIFIABLE.
artifacts:
  - docs/features/mois-des-darons/custom-boards/validation/visual-validation-2026-12-24-0705.md
---

Verdict FAIL. The rows to fix, each with its evidence and its note in the report:

- 31: a line chart by member stretches and shrinks sideways while a slider on tasks moves, because the legend's column of values changes width.
- 54: shares at one position of the slider are not listed largest first, in the legend, the phone cell or the enlarged table. The enlarged table of a line does not follow the position either.
- 88: the ring of a share alone on a desktop board changes size and place from one position to the next.
- D4: texts overlap in low cells, at 375 × 560 and 320 × 568, and up to 660 px high with insets.
- D5: lines and bars by day are flattened at 375 × 560 on a board of four components with a slider.
- D6: a heat map with a slider on members opens on a member hidden in « et N autres », so no cell is drawn.
- D7: the last position of a slider on tasks reads cut in the settings of a component.
- D8: the states of the list do not line up on their right edge.
- D9: the focus frame of the enlarged slider is cut by the table at 375 px, with the keyboard.

Every note of the report belongs to one of these rows, so the run adds no disclosure.
