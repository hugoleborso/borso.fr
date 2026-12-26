# Visual validation — Every screen fits in Safari on a small phone

- Spec: [`../spec/spec.md`](../spec/spec.md)
- App: pragma, at http://localhost:5174, as a production build of d2b82f062
- Run at: 2026-12-26T15:33:34Z
- Tooling: agent-browser 0.45.1
- Continues: [`visual-validation-2026-12-26-1405.md`](visual-validation-2026-12-26-1405.md)

Only the three sentences of the Pragma bullet on the count, the fold and the short line-up were checked.

## Test data

The data is that of [`visual-validation-2026-12-26-1405.md`](visual-validation-2026-12-26-1405.md) and of the reports it continues. Two lines are added:

| Field, list or state | Bound, and the file that holds it | Values |
|---|---|---|
| Length of a line-up around the point where the header folds | none found in the spec | Setlists of 1 to 16 songs, the shortest titles of the seed first, each with and without a vote in progress |
| Songs missing from Spotify | none | 12 songs marked as looked up and not found, in `spotify_checked_at`, so the counts are 1, 8, 11 and 25 |

## Assertions

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| P1 | Pragma bullet | The count of the songs missing from Spotify shows on the "Morceaux" tab only | Opened seven setlists at eight sizes in French and English, tapped through Line-up, Ma partie and back to Morceaux, and read the header | "25 absents de Spotify", "11 absents de Spotify" or "1 absent de Spotify" on Morceaux, nothing on the two other tabs, and the count is back on return. The empty setlist never shows one. `https://screenshots-pr-595.preview.borso.fr/2026-12-26-1513/P1-songs-375.png`, `https://screenshots-pr-595.preview.borso.fr/2026-12-26-1513/P1-lineup-375.png`, `https://screenshots-pr-595.preview.borso.fr/2026-12-26-1513/P1-part-375.png`, `https://screenshots-pr-595.preview.borso.fr/2026-12-26-1513/P1-songs-1280.png`, `https://screenshots-pr-595.preview.borso.fr/2026-12-26-1513/P1-lineup-1280.png` | PASS |
| P2a | Pragma bullet | On a phone, scrolling the line-up folds its header down to the title, on one line, and the tabs | Swiped a 30-song line-up by touch at 375x553, 390x650, 412x720 and 375x812. Scrolled five filled setlists at the phone sizes from 375x540 to 412x720, in French, English, dark, and with the install banner | The header goes from 233 to 109 px with a vote, 171 to 109 without, and 175 to 93 with the banner. The back link, the number of songs and the vote are gone. Names of 120 letters and of 120 W hold on one line. The Spotify and "…" buttons stay. `https://screenshots-pr-595.preview.borso.fr/2026-12-26-1513/P2-top-553.png`, `https://screenshots-pr-595.preview.borso.fr/2026-12-26-1513/P2-folded-553.png`, `https://screenshots-pr-595.preview.borso.fr/2026-12-26-1513/P2-folded-long-name.png`, `https://screenshots-pr-595.preview.borso.fr/2026-12-26-1513/P2-folded-dark.png`, `https://screenshots-pr-595.preview.borso.fr/2026-12-26-1513/P2-fold-plain.gif` | PASS |
| P2b | Pragma bullet | the back link, the number of songs and the vote come back once the list is at its top | Swiped a little down, then back to the top, at the four sizes. Then tapped "Voter" and the back link | Still folded at 55 px from the top, whole again at 0. "Voter" leads to `/vote` and the back link to `/setlists`. Changing tab also brings them back. `https://screenshots-pr-595.preview.borso.fr/2026-12-26-1513/P2-back-553.png`, `https://screenshots-pr-595.preview.borso.fr/2026-12-26-1513/P2-fold-plain.gif` | PASS |
| P2c | Pragma bullet | On a phone, scrolling the line-up folds its header (at 320 by 568) | Swiped the 30-song line-up with a vote by touch at 320x568 | The page scrolled 235 px and the header stayed at 233 px, whole and pinned, with the back link, the number of songs and the vote. `https://screenshots-pr-595.preview.borso.fr/2026-12-26-1513/P2-320x568-not-folded.png` | FAIL |
| P3a | Pragma bullet | A line-up too short to stay scrolled once the header has folded never folds it | Scrolled line-ups of 1 to 16 songs, with and without a vote, with and without the install banner, at six phone sizes, by steps of 6 px then to the end, and read the header at each frame | No line-up that would lose its scroll folds. No header flickers: each one that folds does so once, and opens once at the top. `https://screenshots-pr-595.preview.borso.fr/2026-12-26-1513/P3-12-songs-not-folded.png` | PASS |
| P3b | Pragma bullet | A line-up long enough to stay scrolled once folded does fold ("scrolling the line-up folds its header", the short one being the only exception) | Same sweep, then swiped the 14-song line-up at 375x667 and made the app fold it | The 14-song line-up scrolls 172 px and its header never folds. Folded, it still scrolls 110 px. `https://screenshots-pr-595.preview.borso.fr/2026-12-26-1513/P3-14-songs-not-folded.png`, `https://screenshots-pr-595.preview.borso.fr/2026-12-26-1513/P3-14-songs-if-folded.png` | FAIL |
| I7a | Invariant | pragma, no scroll but one list or a text viewer: line-up with its header folded | `screens.ts` on the folded 30-song line-up | "scrolls nowhere but through one list" at the four sizes that must fit. `https://screenshots-pr-595.preview.borso.fr/2026-12-26-1513/I7a-folded/375x553.png`, `https://screenshots-pr-595.preview.borso.fr/2026-12-26-1513/I7a-folded/1280x720.png` | PASS |
| D9 | Seen | Under the install or "Hors ligne" banner, the title of the folded header is stuck to the top of the window and out of line with its buttons | Scrolled the line-up at 375x540, 375x553 and 375x606 with the install banner, and at 375x553 offline | The title box starts at 0 px. Its middle is at 12 px and that of the buttons at 22. `https://screenshots-pr-595.preview.borso.fr/2026-12-26-1513/D9-title-at-window-top.png`, `https://screenshots-pr-595.preview.borso.fr/2026-12-26-1513/D9-title-offline.png`, `https://screenshots-pr-595.preview.borso.fr/2026-12-26-1513/P2-fold-ios.gif` | FAIL |

## Notes

- **P2c.** At 320x568 the page scrolls in place of the list, and the header does not follow it. It keeps 233 of the 568 px, where the tightest folded header elsewhere keeps 109 without a banner. The spec says "on a phone" without a width, and 320x568 is one of its screens. Behaviour 7 lets that page scroll, but does not exempt it from the fold. On its side, at 667x375, the whole header leaves with the page, tabs included.
- **P3b.** The header stays open for a band of ordinary lengths. "Stays scrolled" is what is left to scroll once folded, which is the room before minus what the header gives (62 px, or 124 with a vote, measured). Without the install banner:

  | Screen | Never folds, though it would stay scrolled | Left to scroll once folded | Folds from |
  |---|---|---|---|
  | 375x553 | 7 to 11 songs | 4 to 116 px | 12 songs |
  | 375x667 | 11 to 14 songs | 2 to 110 px | 15 songs |
  | 390x650 | 11 to 13 songs | 19 to 99 px | 14 songs |
  | 412x720 | 13 to 15 songs | 29 to 85 px | 16 songs |
  | 375x812 | 16 songs, the longest of the sweep | 41 px | not reached with these |

  The figures are the same with a vote. The 110 px of the 14 songs were seen, by making the app take the header for a small one. A 12-song line-up at 375x667 forced the same way keeps the 34 px computed for it.
- **D9.** Measured with the setlists "Set au vote" and "Répétition 16". Their title goes from 0 to 24 px down the window, and starts 20 px from the left where the tabs start at 16. Before the fold, its middle is at 23 px and that of the buttons at 22. A name past 48 characters is not touched: both middles are at 22 px. From 608 px high, and without a banner, both are at 30 px.

## Verdict: FAIL
