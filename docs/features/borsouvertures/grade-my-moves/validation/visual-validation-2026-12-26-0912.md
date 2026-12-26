# Visual validation — Grade the moves of a game, and tell a miss from a blunder

- Spec: [`../spec/spec.md`](../spec/spec.md)
- App: borsouvertures, at http://localhost:5173/ (production build of acc569df7)
- Run at: 2026-12-26T09:15:11Z
- Tooling: agent-browser 0.45.1
- Continues: [`visual-validation-2026-12-26-0852.md`](visual-validation-2026-12-26-0852.md)

D18 PASSes. A defect seen on the same screen FAILs as D19: with no game added, the coach's speech bubble runs over the panel. No other row was checked. The sizes are the six of `screens.ts` plus 844×390, each with and without insets (1280×720 with insets included), in French and in English. Playwright drove the taps and seeds in the browser agent-browser launched.

## Test data

The data is that of [the first report](visual-validation-2026-12-26-0315.md#test-data), with no line added. D18 uses the two alerts at once, then one, then none. D19 uses no alert, with 0 games and with the seeded games.

## Assertions

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| D18 | Seen | The circle of the last mission is nearly stuck to the button of the coach | Open the coach with both bands at the 14 sizes, and read the pixels of the column through the circles at the upright phone sizes | At 375×553 with insets the circle ends at 395 px and the button starts at 403 px. The gap is 8 px, and was 2 px. It is also 8 px at 375×553, at 320×568 and 390×650 with insets and at 320×568 without, and 9 px at 390×650 and 412×720, in both languages. With one band or none it is 9 or 10 px. Sideways the button is beside the missions. Nothing scrolls. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0912/D18-two-bands-fr-375x553i.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0912/D18-two-bands-fr-375x553.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0912/D18-two-bands-en-320x568i.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0912/D18-two-bands-en-390x650i.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0912/D18-two-bands-fr-667x375i.png` | PASS |
| D19 | Seen | The coach's speech bubble runs over the panel below it when no game is added | Open the coach with no game and no band at the 14 sizes, then with games, and read the pixels under the bubble | At 375×553 the bubble's body ends at 211 px, its 5 px shadow ends at 216 px, and the panel starts at 213 px. The shadow covers 3 px of the panel. It is the same 3 px at every upright size, with and without insets, and at 1280×720, in both languages. With games the shadow stops 1 px above the panel. `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/funny-davinci-zqb4v7/docs/features/borsouvertures/grade-my-moves/validation/visual-validation-2026-12-26-0912/D19-bubble-panel-fr-375x553.png` `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/funny-davinci-zqb4v7/docs/features/borsouvertures/grade-my-moves/validation/visual-validation-2026-12-26-0912/D19-bubble-panel-fr-375x553i.png` `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/funny-davinci-zqb4v7/docs/features/borsouvertures/grade-my-moves/validation/visual-validation-2026-12-26-0912/D19-bubble-panel-en-412x720.png` `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/funny-davinci-zqb4v7/docs/features/borsouvertures/grade-my-moves/validation/visual-validation-2026-12-26-0912/D19-with-games-fr-375x553i.png` | FAIL |

## Notes

- D19: the bubble and the panel have the same cream colour, `#fbecc8`, so where they meet only the shadow parts them and the bubble looks stuck to the panel. It is the first screen of a new reader, the one with « Ajouter mes parties ». The bubble's box ends 2 px above the panel, but its shadow is 5 px high. With games the box ends 6 px above, which leaves 1 px of ground.
- D19, room left: at 375×553 with insets and no game, that screen has no spare height. The panel ends 5 px below the top of the bar at the bottom, and the button ends 1 px above that bar, where 6 px stay with a band or with games. Nothing is cut and nothing scrolls, but moving the bubble up there needs height taken elsewhere, as it already starts at the bottom edge of the header (98 px).

## Verdict: FAIL
