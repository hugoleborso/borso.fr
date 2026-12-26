# Visual validation — Grade the moves of a game, and tell a miss from a blunder

- Spec: [`../spec/spec.md`](../spec/spec.md)
- App: borsouvertures, at http://localhost:5173/ (production build of ea848313a)
- Run at: 2026-12-26T09:07:22Z
- Tooling: agent-browser 0.45.1
- Continues: [`visual-validation-2026-12-26-0834.md`](visual-validation-2026-12-26-0834.md)

D16 and D17 PASS. The space that freed the second band was taken from inside the panel, and the last mission now nearly touches the button, which FAILs as D18. No other row was checked. The sizes are the six of `screens.ts` plus 844×390, each with and without insets, in French and in English. Playwright drove the taps and seeds in the browser agent-browser launched.

## Test data

The data is that of [the first report](visual-validation-2026-12-26-0315.md#test-data), with no line added. D16 uses the daily goal of 500, D17 and D18 the two alerts at once.

## Assertions

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| D16 | Seen | Stars stick out of the letters on the goal reached screen | Hide the decor, then count the pixels of text under each star, and cross each star with the boxes of the texts, the coach and the button, at the 14 sizes in both languages | None of the 26 stars meets a text, the coach or the button at any size. The nearest to the title is 10 px left of « Objectif » at 375×553. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0852/D16-goal-fr-375x553.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0852/D16-goal-en-320x568i.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0852/D16-goal-fr-375x553i.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0852/D16-goal-en-390x650i.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0852/D16-goal-fr-667x375.png` | PASS |
| D17 | Seen | The second band is stuck to the panel of the coach | Open the coach with both bands at the 14 sizes, and measure the boxes | At 375×553 with insets the band ends at 178 px and the panel starts at 187 px, in both languages. That is 9 px, beside the 8 px between the two bands. Every other upright size has more, and sideways the band is beside the panel. Nothing scrolls. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0852/D17-two-bands-fr-375x553i.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0852/D17-two-bands-en-375x553i.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0852/D17-two-bands-fr-320x568i.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0852/D17-two-bands-fr-667x375i.png` | PASS |
| D18 | Seen | The circle of the last mission is nearly stuck to the button of the coach | On the same screens, read the pixels of the column through the circles | At 375×553 with insets the circle ends at 397 px and the button starts at 399 px. The gap is 2 px, and was 4 px in the picture of the last run. It is also 2 px at 375×553, at 320×568 with and without insets and at 390×650 with insets, in both languages. It is 9 px at 390×650 and 412×720. `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/funny-davinci-zqb4v7/docs/features/borsouvertures/grade-my-moves/validation/visual-validation-2026-12-26-0852/D18-circle-button-fr-375x553i.png` `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/funny-davinci-zqb4v7/docs/features/borsouvertures/grade-my-moves/validation/visual-validation-2026-12-26-0852/D18-circle-button-en-320x568i.png` | FAIL |

## Notes

- D18: it needs both bands. The circles are 10 px apart from each other, so 2 px above the button reads as a collision. `getBoundingClientRect()` says 8 px, because the button is painted 6 px above its own box, so only the pixels show it. With one band the boxes are 2 px further apart.

## Verdict: FAIL
