# Visual validation — Grade the moves of a game, and tell a miss from a blunder

- Spec: [`../spec/spec.md`](../spec/spec.md)
- App: borsouvertures, at http://localhost:5173/ (production build of d7f49252b)
- Run at: 2026-12-26T09:31:05Z
- Tooling: agent-browser 0.45.1
- Continues: [`visual-validation-2026-12-26-0920.md`](visual-validation-2026-12-26-0920.md)

D19 and D20 PASS. No other row was checked. The sizes are the six of `screens.ts` plus 844×390, each with and without insets, in French and in English. Playwright drove the seeds and the taps in the browser agent-browser launched.

## Test data

The data is that of [the first report](visual-validation-2026-12-26-0315.md#test-data), with no line added. Both rows use no alert, with 0 games. D19 also uses the seeded games.

## Assertions

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| D19 | Seen | The coach's speech bubble runs over the panel below it when no game is added | Open the coach with no game and no band at the 14 sizes, then with games, measure the boxes and read the pixels under the bubble | Fixed. At 375×553 the bubble's body ends at 211 px, its 5 px shadow at 216 px, and the panel starts at 221 px, which leaves 5 px of green ground. The box ends 10 px above the panel at every upright size and at 1280×720, with no game and with games, in both languages. Sideways the bubble is beside the panel. Nothing scrolls, and « C'est parti ! » ends 6 px or more above the bar at the bottom. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0928/D19-bubble-panel-fr-375x553.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0928/D19-bubble-panel-fr-1280x720.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0928/D19-bubble-panel-en-412x720.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0928/D19-with-games-fr-375x553i.png` | PASS |
| D20 | Seen | The underlined « Ajouter mes parties » nearly touches the bottom edge of the bubble | On the screens of D19 with no game, read the pixels from the underline down to the shadow, then tap the button at 375×553 and at 667×375 | Fixed. At 375×553 with insets the underline ends at 168 px and the bubble's body ends at 177 px. The gap is 9 px, where it was 3 px. It is also 9 px at 375×553, at 320×568 with and without insets, at 390×650 with insets and at 667×375 with insets, in both languages, and at 667×375 without insets in French. It is 15 px or 21 px at every other size. The text of the button does not touch the message above it at any size. The tap opens *Tes parties* at both sizes. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0928/D20-underline-fr-375x553i.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0928/D20-underline-en-320x568i.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0928/D20-underline-fr-667x375i.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0928/D20-underline-fr-667x375.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0928/D20-underline-en-844x390i.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0928/D20-before-and-after-zoomed-fr-375x553i.png` | PASS |

## Notes

## Verdict: PASS
