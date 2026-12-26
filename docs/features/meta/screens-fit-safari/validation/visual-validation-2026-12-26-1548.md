# Visual validation — Every screen fits in Safari on a small phone

- Spec: [`../spec/spec.md`](../spec/spec.md)
- App: pragma, at http://localhost:5174, as a production build of 8c753f4fd
- Run at: 2026-12-26T16:04:03Z
- Tooling: agent-browser 0.45.1
- Continues: [`visual-validation-2026-12-26-1513.md`](visual-validation-2026-12-26-1513.md)

Only P2a, P2b, P2c, P3a, P3b, I7a and D9 of that report were checked again, with the sentence of the Pragma bullet on the phone on its side, as P4a and P4b. D10 is new.

## Test data

The data is that of [`visual-validation-2026-12-26-1513.md`](visual-validation-2026-12-26-1513.md) and of the reports it continues. One line is added:

| Field, list or state | Bound, and the file that holds it | Values |
|---|---|---|
| Phone turned on its side while the header is folded, and turned back | none | 375x667 to 667x375 and back, 320x568 to 568x320 and back |

568x320 is not one of the six screens. It is the 320x568 one on its side, which the new sentence of the spec names.

## Assertions

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| P2a | Pragma bullet | On a phone, scrolling the line-up folds its header down to the title, on one line, and the tabs | Swiped a 30-song line-up by touch at 375x553, 375x667, 390x650, 412x720 and 375x812, with and without the install banner. Scrolled the filled setlists in French, English and dark | The header goes from 233 to 109 px with a vote, 171 to 109 without, and 175 to 93 with the banner on a low phone. The back link, the number of songs and the vote are gone. Names of 120 letters and of 120 W hold on one line. `https://screenshots-pr-595.preview.borso.fr/2026-12-26-1548/P2-top-553.png`, `https://screenshots-pr-595.preview.borso.fr/2026-12-26-1548/P2-folded-553.png`, `https://screenshots-pr-595.preview.borso.fr/2026-12-26-1548/P2-folded-long-name.png`, `https://screenshots-pr-595.preview.borso.fr/2026-12-26-1548/P2-folded-dark.png`, `https://screenshots-pr-595.preview.borso.fr/2026-12-26-1548/P2-fold-plain.gif` | PASS |
| P2b | Pragma bullet | the back link, the number of songs and the vote come back once the list is at its top | Swiped a little down, then back to the top, at the same five sizes and at 320x568. Then tapped "Voter" and the back link | Still folded 84 to 158 px from the top, whole again at 0. "Voter" leads to `/vote` and the back link to `/setlists`. D10 holds the one path where they do not come back. `https://screenshots-pr-595.preview.borso.fr/2026-12-26-1548/P2-back-553.png`, `https://screenshots-pr-595.preview.borso.fr/2026-12-26-1548/P2-back-320.png`, `https://screenshots-pr-595.preview.borso.fr/2026-12-26-1548/P2-fold-plain.gif` | PASS |
| P2c | Pragma bullet | On a phone, scrolling the line-up folds its header (at 320 by 568) | Swiped the 30-song line-up with a vote by touch at 320x568, with and without the install banner | The page scrolls, and the header goes from 233 to 109 px, or 175 to 93 with the banner. It stays pinned at the top, and is whole again at the top of the page. `https://screenshots-pr-595.preview.borso.fr/2026-12-26-1548/P2-top-320.png`, `https://screenshots-pr-595.preview.borso.fr/2026-12-26-1548/P2-folded-320.png`, `https://screenshots-pr-595.preview.borso.fr/2026-12-26-1548/P2-folded-320-long-name.png` | PASS |
| P3a | Pragma bullet | A line-up too short to stay scrolled once the header has folded never folds it | Scrolled line-ups of 1 to 16 songs, with and without a vote, with and without the install banner, at the six phone sizes of the last report and at 320x568, by steps of 6 px then to the end, and read the header at each frame | Every line-up that folds keeps at least 10 px of scroll. None flickers: each folds once and opens once, at 0. `https://screenshots-pr-595.preview.borso.fr/2026-12-26-1548/P3-11-songs-not-folded.png`, `https://screenshots-pr-595.preview.borso.fr/2026-12-26-1548/P3-7-songs-320-not-folded.png` | PASS |
| P3b | Pragma bullet | A line-up long enough to stay scrolled once folded does fold | Same sweep, then the 14-song line-up at 375x667 | The 14 songs that never folded now do, and keep 110 px of scroll. The only line-ups left open would keep 2 or 4 px, see Notes. `https://screenshots-pr-595.preview.borso.fr/2026-12-26-1548/P3-14-songs-folded.png` | PASS |
| P4a | Pragma bullet | A phone on its side keeps its header whole, and the header leaves the screen with the page (at 667 by 375) | Swiped the 30-song line-up with a vote at 667x375, then folded it at 375x667 and turned the phone | The header stays at 241 px with the back link, the number of songs and the vote. It moves with the page, from 0 to 45 px then 315 px above the window. Turned while folded, it is whole too. `https://screenshots-pr-595.preview.borso.fr/2026-12-26-1548/P4-side-top.png`, `https://screenshots-pr-595.preview.borso.fr/2026-12-26-1548/P4-side-leaving.png`, `https://screenshots-pr-595.preview.borso.fr/2026-12-26-1548/P4-side-scrolled.png`, `https://screenshots-pr-595.preview.borso.fr/2026-12-26-1548/P4-turned-667x375-whole.png` | PASS |
| P4b | Pragma bullet | A phone on its side keeps its header whole (the 320 by 568 phone, turned while its header is folded) | Swiped the same line-up at 320x568 until it folded, turned to 568x320, and scrolled to the top | The header stays folded at 109 px at the top of the page, with no back link, number of songs or vote. Opened directly at 568x320, it is whole at 233 px. `https://screenshots-pr-595.preview.borso.fr/2026-12-26-1548/P4-turned-568x320-folded.png` | FAIL |
| I7a | Invariant | pragma, no scroll but one list or a text viewer: line-up with its header folded | `screens.ts` on the folded 30-song line-up | "scrolls nowhere but through one list" at the four sizes that must fit. `https://screenshots-pr-595.preview.borso.fr/2026-12-26-1548/I7a-folded/375x553.png`, `https://screenshots-pr-595.preview.borso.fr/2026-12-26-1548/I7a-folded/1280x720.png` | PASS |
| D9 | Seen | Under the install or "Hors ligne" banner, the title of the folded header is level with its buttons and lined up with the tabs | Scrolled three setlists at eight phone sizes from 320x568 to 412x720 with and without the install banner. Looked at 375x553 offline | With the banner on a low phone, the title box starts at 10 px and its middle is at 22 px, as is that of the buttons. Elsewhere both are at 30 px. Title and tabs both start at 16 px. `https://screenshots-pr-595.preview.borso.fr/2026-12-26-1548/D9-title-install-banner.png`, `https://screenshots-pr-595.preview.borso.fr/2026-12-26-1548/D9-title-offline.png`, `https://screenshots-pr-595.preview.borso.fr/2026-12-26-1548/P2-fold-ios.gif` | PASS |
| D10 | Seen | At 320 by 568, turning the phone and back leaves the header folded at the top of the page | Folded the line-up at 320x568, turned to 568x320, scrolled to the top, turned back, then swiped down seven times | At 0 px of scroll the header is still folded, with no back link, number of songs or vote. Swiping down does not bring them back. Scrolling 40 px away and back to the top does. `https://screenshots-pr-595.preview.borso.fr/2026-12-26-1548/D10-upright-at-top-folded.png` | FAIL |

## Notes

- **P4b.** Same result with and without the install banner. The phones 375 px wide and more are not touched where measured, 375x667 turned to 667x375. At 568 px wide the page still takes the phone layout, which 667 px does not.
- **D10.** Same result with and without the install banner. It starts from the state of P4b. On the 375x667 phone, turning and turning back keeps the list where it was, and the header opens at the top.
- **P3b.** Passed on a reading the spec does not settle. Without the banner, 7 songs at 375x553 would keep 4 px of scroll and 11 songs at 375x667 would keep 2, as would 11 songs at 412x720 with the banner, and their header stays open. This holds with and without a vote. No finger can tell such a list from one that does not scroll, so they were counted as too short. The first line-ups that fold, without the banner:

  | Screen | Folds from | Left to scroll once folded |
  |---|---|---|
  | 320x568 | 8 songs | 17 px |
  | 375x540 | 7 songs | 17 px |
  | 375x553 | 8 songs | 32 px |
  | 375x667 | 12 songs | 34 px |
  | 390x650 | 11 songs | 19 px |
  | 412x720 | 13 songs | 29 px |
  | 375x812 | 16 songs | 41 px |

## Verdict: FAIL
