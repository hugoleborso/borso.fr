---
status: failed
summary: Visual validation run 1 is FAIL, with 81 rows PASS, 7 FAIL (03, 29, 54, 65, D1, D2, D3) and none UNVERIFIABLE.
artifacts:
  - docs/features/mois-des-darons/custom-boards/validation/visual-validation-2026-12-24-0621.md
---

Verdict FAIL. The rows to fix, each with its evidence and its note in the report:

- 03: published boards show no state in the list.
- 29: a slider position still cut reads cut in the enlarged component too.
- 54: members at `0 %` stay in the legend and the table of the shares.
- 65: a decision on a board its author deleted reads « Ce tableau n'existe pas. » instead of « Cette proposition a changé entre-temps. ».
- D1: a bubble chart of two cells loses its vertical axis on a phone.
- D2: a line of two cells wastes its height on a phone, and bars by day do the same.
- D3: names of bubbles interrupt the horizontal axis at 375 px.

One note without a row: an enlarged light leaves more than half of the sheet empty at 1280 px. The report asks whether to centre and enlarge it.
