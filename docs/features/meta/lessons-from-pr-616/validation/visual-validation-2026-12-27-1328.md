# Visual validation — A crowded Archipel table never draws two parts over each other

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Continues: [`visual-validation-2026-12-27-1256.md`](visual-validation-2026-12-27-1256.md)
- App: archipel, at http://localhost:5181/, commit `43b750080`
- Run at: 2026-12-27T13:47:47Z
- Tooling: agent-browser 0.45.1, and Playwright 1.66.1 for the measures that repeat one state on the six sizes
- Rows checked: 01, 09c, D7 and behaviour 9. No design is linked.
- The games were created through the API. Their board, hands and phase were then written in the local database, and the offers and answers went through the API.

## Test data

The data is in [the report of 11:50](visual-validation-2026-12-27-1150.md), with the lines the reports of [12:31](visual-validation-2026-12-27-1231.md) and [12:56](visual-validation-2026-12-27-1256.md) add. No field, list or state is new. The 28 splits with 14 sets of counts now also go over own offers of 5 kinds for 3 and 7 for 1, with names of 24 W.

## Assertions

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| 01 | Behaviour 1 | In a rush of six players with cities, with an own offer sent and another offer received, no part of the own offer is under the received one, whatever the cards of both and the names of the players | Crossed the received offer with every part of the own one at the six sizes. Own offers of 2 kinds for 2, 4 for 4, 5 for 3, 7 for 1 and 1 for 7. Received offers of Test data | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-1328/01-four-crossed-offers-320.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-1328/01-four-crossed-offers-375.png` 0 part covered in 8484 cases with no inset, and in 336 with insets of 50 and 34 px. The least gap is 2 px. Two received offers with five sets of names give 0 too, in 60 cases | PASS |
| 09a | Behaviour 9 | A received offer of more than six pictures and numbers draws one picture of each kind with its count, smaller | Offered 3 wood, 3 brick and 3 wheat for 1 ore, seven marks, then 2 wood and 2 brick for 2 ore, six marks | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-1328/09a-seven-marks-375.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-1328/09a-six-marks-375.png` Seven marks give one picture of 16 px for each kind with its count. Six keep the pictures of 26 px, two for each kind. A single card shows no 1 | PASS |
| 09b | Behaviour 9 | Any offer the game accepts, up to seven kinds for one with twelve cards of each, stays clear of its buttons on the six screens | The 28 splits with 14 sets of counts at the six sizes, over three own offers | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-1328/09b-seven-for-one-320.png` 0 contact in 7056 cases. The least space before the refuse button is 2.1 px at 320 px wide and 6 px elsewhere | PASS |
| 09c | Behaviour 9 | The same offers stay clear of the own offer on the six screens | The same offers over own offers of 2 kinds for 2, 5 for 3 and 7 for 1, then the tallest ones over 4 for 4 and 1 for 7 | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-1328/01-four-crossed-offers-320.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-1328/09c-one-for-seven-390-412-1280.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-1328/09c-one-for-seven-667.png` Fixed. The least gap is 2 px. The received offer is 98 px high at most, where it was 188 | PASS |
| 09d | Behaviour 9 | A received offer can be refused by touch | `scripts/phone.sh touch` on its refuse button at 375 x 553 | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-1328/09d-refused-375.png` `isRealTouch: true`, and the offer leaves the screen | PASS |
| 09e | Behaviour 9 | At least one answer to the own offer shows whole | Counted the answers whose box is whole inside the list, in every case of rows 09b and 09c | `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-616/docs/features/meta/lessons-from-pr-616/validation/visual-validation-2026-12-27-1328/09e-answer-cut-seven-for-one-320.png` `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-616/docs/features/meta/lessons-from-pr-616/validation/visual-validation-2026-12-27-1328/09e-answer-cut-five-for-three-320.png` At 320 x 568 with names of 24 W, a received offer of 12 wood for 1 paper, 12 cloth and 1 coin leaves a list of 72 px for answers of 76.6 px. None is whole and the marks of the first line are cut. It happens over own offers of 5 kinds for 3, 7 for 1 and 1 for 7. Every other case with no inset shows three answers whole or more | FAIL |
| D7 | Seen | At 320 x 568 a tall received offer leaves the answers to the own offer too short to read | The received offers that failed at 12:56, 5 and 6 kinds against 1 with 3 cards of each, over own offers of 2 for 2, 5 for 3 and 7 for 1 | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-1328/D7-six-for-one-320.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-1328/D7-six-for-one-over-five-for-three-320.png` Fixed for these offers. The first line of answers is whole, with its names and marks. Row 09e holds the one offer that still cuts them | PASS |

## Notes

- **09e**. The offer counts six marks (1 picture and its number, then 1, 2 and 1), so `MOST_MARKS_IN_AN_OFFER = 6` keeps the large cards. At 320 px wide the three kinds asked stand one per line, and the bar is 98 px high. A list of 76.6 px would be enough, so 4.6 px are missing. With names of 24 ordinary characters the answers are 63.9 px high and three show whole. With short names three do too. The answers can still be reached by scrolling the list.
- **09e, with insets of 50 and 34 px**. Not part of the verdict. With 24 W, no answer is whole at 320 x 568 over the own offers of 5 for 3, 7 for 1 and 1 for 7, whatever the received offer, nor over 2 for 2 when the received one is 88 px high. The same goes at 375 x 553 over 7 for 1 and 1 for 7. The picture is `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-616/docs/features/meta/lessons-from-pr-616/validation/visual-validation-2026-12-27-1328/09e-insets-320-375.png`. The spec names no inset, and commit `ee55c5b8a` dismissed these insets at 375 x 553 because no known phone of that size has a notch. I know of none at 320 x 568 either.
- **01**. With the same insets the table still scrolls by 37 px at 375 x 553, which that commit dismissed. Nothing is covered.

## Verdict: FAIL
