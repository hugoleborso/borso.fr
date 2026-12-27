# Visual validation — A crowded Archipel table never draws two parts over each other

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Continues: [`visual-validation-2026-12-27-1328.md`](visual-validation-2026-12-27-1328.md)
- App: archipel, at http://localhost:5181/, commit `5b7b4112a`
- Run at: 2026-12-27T15:07:05Z
- Tooling: agent-browser 0.45.1, and Playwright 1.66.1 for the measures that repeat one state on the six sizes
- Rows checked: 09e and behaviour 9. No design is linked.
- The games were created through the API. Their board, hands and phase were then written in the local database, and the offers and answers went through the API.

## Test data

The data is in [the report of 11:50](visual-validation-2026-12-27-1150.md), with the lines the reports of [12:31](visual-validation-2026-12-27-1231.md) and [12:56](visual-validation-2026-12-27-1256.md) add. One state is new in the spec.

| Field, list or state | Bound, as the line of code that sets it, pasted with its `path:line` | Values |
|---|---|---|
| Kinds on one side drawn large under 360 px wide | `const MOST_LARGE_KINDS_A_SIDE = 2;` at `apps/archipel/site/src/components/organisms/rush/RushOfferBar.tsx:24` | 2 for 2 and 3 for 1, one card of each |

The 25872 cases are the 28 splits with 14 sets of counts at six sizes, 2352 for each pair of names and own offer. Names of 24 ordinary characters went over the five own offers, short names over 5 for 3 and 7 for 1, and 24 W over 2 for 2, 5 for 3, 7 for 1 and 1 for 7.

## Assertions

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| 09a | Behaviour 9 | A received offer of more than six pictures and numbers draws one picture of each kind with its count, smaller | Offered 3 wood, 3 brick and 3 wheat for 1 ore, seven marks, then 2 wood and 2 brick for 2 ore, six marks, at 375 x 553 | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-1414/09a-seven-marks-375.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-1414/09a-six-marks-375.png` Seven marks give one small picture for each kind, « 3 », « 3 », « 3 » beside them. Six keep the large pictures, two for each kind | PASS |
| 09f | Behaviour 9 | Under 360 px wide, three kinds on one side are enough to draw them smaller | Offered 1 wood, 1 brick and 1 wheat for 1 ore at 320 x 568 and 375 x 553, then two kinds for two at 320 x 568 | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-1414/09a-three-kinds-320.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-1414/09a-three-kinds-375.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-1414/09a-two-kinds-320.png` Three kinds are small at 320 px wide and large at 375. Two kinds a side stay large at 320 | PASS |
| 09b | Behaviour 9 | Any offer the game accepts, up to seven kinds for one with twelve cards of each, stays clear of its buttons on the six screens | The 28 splits with 14 sets of counts at the six sizes, in 11 sets of names and own offers | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-1414/09b-seven-for-one-320.png` 0 contact in 25872 cases. The least space before the refuse button is 2.1 px at 320 px wide and 6 px elsewhere | PASS |
| 09c | Behaviour 9 | The same offers stay clear of the own offer on the six screens | The same cases, over own offers of 2 kinds for 2, 4 for 4, 5 for 3, 7 for 1 and 1 for 7 | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-1414/09c-one-for-seven-320.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-1414/09c-one-for-seven-375.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-1414/09c-four-other-screens.png` 0 part covered in 25872 cases, and in 336 with insets of 50 and 34 px. The least gap is 2 px. The received offer is 88 px high at most, where it was 98 | PASS |
| 09d | Behaviour 9 | A received offer can be refused by touch | `scripts/phone.sh touch` on its refuse button at 375 x 553 | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-1414/09d-refused-375.png` `isRealTouch: true`, and the offer leaves the screen | PASS |
| 09e | Behaviour 9 | With no inset at least one answer to the own offer shows whole when the names are ordinary words of up to 24 characters. With 24 W, or with an answer that is a long counter, it may take a scroll | Counted the answers whose box is whole inside the list, in the same cases, then repeated the offer that failed, 12 wood for 1 paper, 12 cloth and 1 coin | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-1414/09e-first-failed-offer-24-characters-320.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-1414/09e-first-failed-offer-24-w-320.png` Fixed. Three answers or more are whole in the 25872 cases, 24 W included. The offer that failed now leaves a list of 114 px for answers of 63.9 px with names of 24 characters and 76.6 px with 24 W | PASS |

## Notes

- **09e, not measured**. No case holds a long counter, because a rush refuses a counter. The spec allows a scroll there.
- **09e, with insets of 50 and 34 px**. Not part of the verdict, because the spec says « with no inset ». Names of 24 characters leave no whole answer at 320 x 568 over own offers of 5 for 3, 7 for 1 and 1 for 7, nor at 375 x 553 over 7 for 1 and 1 for 7. The table also scrolls by 37 px at 375 x 553, which commit `ee55c5b8a` dismissed.

## Verdict: PASS
