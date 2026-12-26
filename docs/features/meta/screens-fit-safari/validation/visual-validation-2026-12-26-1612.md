# Visual validation — Every screen fits in Safari on a small phone

- Spec: [`../spec/spec.md`](../spec/spec.md)
- App: pragma, at http://localhost:5174, as a production build of 146dbcebc
- Run at: 2026-12-26T16:36:05Z
- Tooling: agent-browser 0.45.1
- Continues: [`visual-validation-2026-12-26-1548.md`](visual-validation-2026-12-26-1548.md)

Only P2a, P2b, P2c, P4a, P4b and D10 of that report were checked again. D11 is new.

## Test data

The data is that of [`visual-validation-2026-12-26-1548.md`](visual-validation-2026-12-26-1548.md) and of the reports it continues, loaded with the scripts of that run. One line is added:

| Field, list or state | Bound, and the file that holds it | Values |
|---|---|---|
| Phone turned on its side while the header is folded, under a banner | none | 320x568 to 568x320, 375x553 to 553x375 and 375x667 to 667x375, each with the install banner, offline, and with neither |

568x320 and 553x375 are not among the six screens. They are two of them on their side, which the spec's sentence names.

## Assertions

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| P2a | Pragma bullet | On a phone, scrolling the line-up folds its header down to the title, on one line, and the tabs | Swiped a 30-song line-up with a vote by touch at 375x553, 375x667, 390x650, 412x720 and 375x812, with and without the install banner. Swiped the names of 120 letters and of 120 W at 375x553 and 375x667. Looked at 375x553 in dark | The header goes from 233 to 109 px, and from 175 to 93 with the banner at 375x553. The back link, the number of songs and the vote are gone. The long names hold on one line. `https://screenshots-pr-595.preview.borso.fr/2026-12-26-1612/P2-top-553.png`, `https://screenshots-pr-595.preview.borso.fr/2026-12-26-1612/P2-folded-553.png`, `https://screenshots-pr-595.preview.borso.fr/2026-12-26-1612/P2-folded-long-name.png`, `https://screenshots-pr-595.preview.borso.fr/2026-12-26-1612/P2-folded-dark.png` | PASS |
| P2b | Pragma bullet | the back link, the number of songs and the vote come back once the list is at its top | Swiped a little down, then back to the top, at the same five sizes and at 320x568. Then tapped "Voter" and the back link | Still folded 84 to 126 px from the top, whole again at 0. "Voter" leads to `/vote` and the back link to `/setlists`. `https://screenshots-pr-595.preview.borso.fr/2026-12-26-1612/P2-back-553.png`, `https://screenshots-pr-595.preview.borso.fr/2026-12-26-1612/P2-back-320.png` | PASS |
| P2c | Pragma bullet | On a phone, scrolling the line-up folds its header (at 320 by 568) | Swiped the 30-song line-up with a vote by touch at 320x568, with and without the install banner | The page scrolls, and the header goes from 233 to 109 px, or 175 to 93 with the banner. It stays pinned, and is whole again at the top. `https://screenshots-pr-595.preview.borso.fr/2026-12-26-1612/P2-top-320.png`, `https://screenshots-pr-595.preview.borso.fr/2026-12-26-1612/P2-folded-320.png` | PASS |
| P4a | Pragma bullet | A phone on its side, turned with a folded header or not, keeps its header whole, and the header leaves the screen with the page (375 by 667 turned to 667 by 375) | Swiped the 30-song line-up opened at 667x375. Then folded it at 375x667, turned the phone, scrolled away and back. Same with the install banner, and turned offline | Whole at 241 px both ways, with the back link, the number of songs and the vote. It moves with the page, up to 340 px above the window. `https://screenshots-pr-595.preview.borso.fr/2026-12-26-1612/P4-side-top.png`, `https://screenshots-pr-595.preview.borso.fr/2026-12-26-1612/P4-side-scrolled.png`, `https://screenshots-pr-595.preview.borso.fr/2026-12-26-1612/P4-375x667-2-turned-set4.png` | PASS |
| P4b | Pragma bullet | A phone on its side, turned with a folded header or not, keeps its header whole, and the header leaves the screen with the page (320 by 568 turned to 568 by 320) | Folded the same line-up at 320x568, turned to 568x320, scrolled away and to the top. Same with the install banner, and offline | Without a banner it is whole at 233 px, as when opened on its side, and leaves with the page. With the install banner or "Hors ligne", it is broken as D11 says, 273 px high where it is 175 when opened on its side. `https://screenshots-pr-595.preview.borso.fr/2026-12-26-1612/P4-320x568-2-turned-set4.png`, `https://screenshots-pr-595.preview.borso.fr/2026-12-26-1612/P4-320x568-4-side-top.png`, `https://screenshots-pr-595.preview.borso.fr/2026-12-26-1612/D11-ios-320x568-turned.png`, `https://screenshots-pr-595.preview.borso.fr/2026-12-26-1612/D11-ios-320x568-opened-on-side.png` | FAIL |
| D10 | Seen | At 320 by 568, turning the phone and back no longer leaves the header folded at the top of the page | Folded the line-up at 320x568, turned to 568x320, scrolled to the top, turned back. Three setlists, with and without the install banner | At 0 px of scroll the header is whole. It folds again on the next swipe and opens at the top. `https://screenshots-pr-595.preview.borso.fr/2026-12-26-1612/P4-320x568-5-upright-top.png`, `https://screenshots-pr-595.preview.borso.fr/2026-12-26-1612/P4-320x568-5-upright-top-banner.png`, `https://screenshots-pr-595.preview.borso.fr/2026-12-26-1612/P4-320x568-6-top.png` | PASS |
| D11 | Seen | With the install banner or "Hors ligne", turning a phone whose header is folded breaks the header | Folded "Set au vote" at 320x568 and at 375x553, turned the phone, waited 3 s, then scrolled 1 px | "Setlists" is written one letter per line, 140 px high, and the title lies over its first letter. The header is 273 px high in place of 175. It is still so after 3 s, and right after 1 px of scroll. `https://screenshots-pr-595.preview.borso.fr/2026-12-26-1612/D11-ios-375x553-turned.png`, `https://screenshots-pr-595.preview.borso.fr/2026-12-26-1612/D11-ios-375x553-opened-on-side.png`, `https://screenshots-pr-595.preview.borso.fr/2026-12-26-1612/D11-ios-320x568-turned.png`, `https://screenshots-pr-595.preview.borso.fr/2026-12-26-1612/D11-offline-375x553-turned.png`, `https://screenshots-pr-595.preview.borso.fr/2026-12-26-1612/D11-offline-320x568-turned.png` | FAIL |

## Notes

- **P4b.** The defect of the last report is gone: the header no longer stays folded on its side. What fails is the header under a banner, the same thing as D11, on the 320x568 phone.
- **D11.** Seen on "Set au vote", whose name is short. With the name of 120 letters the turned header is the same as when opened on its side. 375x667 turned to 667x375 is right with both banners. Without a banner all three phones are right. The app's other strips, such as the one of a listening session, were not tried.

## Verdict: FAIL
