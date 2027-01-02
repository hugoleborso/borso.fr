---
status: failed
summary: "Visual validation run 1 fails on two local display defects: the points badge hides 6 px of a counted 8 or 7 on short screens, and a vertical seam runs beside the round numbers of the grid."
artifacts:
  - docs/features/skull-king/expansion-cards/validation/visual-validation-2027-01-02-0038.md
---

Verdict: FAIL, two local code defects (D1 and D2).

## Disclosures

- 31 (UNVERIFIABLE): the English text of the spec's error case 11 cannot be reached in the browser, because the app is always in French and offers no language choice. docs/features/skull-king/expansion-cards/validation/visual-validation-2027-01-02-0038.md
- 54 (UNVERIFIABLE): the English labels cannot be reached in the browser, because the app always opens in French. docs/features/skull-king/expansion-cards/validation/visual-validation-2027-01-02-0038.md

## Findings

- D1 (FAIL, defect): the digit of a counted 8 or 7 is not whole on short phones. At 375x553, 390x650, 320x568 and 667x375 the badge starts at 40.8 px and the digit ends at 47.1 px, so 6 px are hidden. At 412x720 and 1280x720 both are whole. Notes: the card loses its bottom (44x53 px instead of 44x62) while the badge keeps its height, on the results and in the correction sheet; unlit cards show the whole digit. docs/features/skull-king/expansion-cards/validation/visual-validation-2027-01-02-0038.md
- D2 (FAIL, defect): the round grid has a vertical seam beside the round numbers, clearest on rounds 5 and 6. Mean brightness goes from 25.7 to 30.2 of 255 between x 20 and 21 at twelve players, and from 25.4 to 30.2 at eight. Notes: the column now carries `bg-panel`, which draws the wood texture again from its own origin; `main` has no background there (read in the diff of ScoreGrid.tsx). It shows at three, eight and twelve players. docs/features/skull-king/expansion-cards/validation/visual-validation-2027-01-02-0038.md
- 11 (Notes, spec defect): two lines of the spec disagree. "Three rows" is labelled a computation, and the later decision says the ten cards always take two. The screen shows two, so the first line is out of date. docs/features/skull-king/expansion-cards/validation/visual-validation-2027-01-02-0038.md
- Notes, no row number (coverage gap): the refusals of a Rascal bet, of a missed mark and of a name were not raced in the browser. docs/features/skull-king/expansion-cards/validation/visual-validation-2027-01-02-0038.md
- Notes, no row number (tooling defect): the first run of `pnpm screens` crashed because the production build of the served site ran at the same time. The result quoted is the second run, alone. docs/features/skull-king/expansion-cards/validation/visual-validation-2027-01-02-0038.md
