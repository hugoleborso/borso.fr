# Visual validation — Every screen fits in Safari on a small phone

- Spec: [`../spec/spec.md`](../spec/spec.md)
- App: last-loop-lepin, at http://localhost:5173. pragma, at http://localhost:5174
- Run at: 2026-12-26T14:22:20Z
- Tooling: agent-browser 0.45.1. Both ran as production builds
- Continues: [`visual-validation-2026-12-26-1243.md`](visual-validation-2026-12-26-1243.md)

## Test data

The data is in the *Test data* sections of [`visual-validation-2026-12-26-1243.md`](visual-validation-2026-12-26-1243.md) and of the reports it continues. Two lines are added:

| Field, list or state | Bound, and the file that holds it | Values |
|---|---|---|
| Setlist page back on the network while the server does not answer | none, the install offer now depends on the network, `apps/pragma/site/src/components/organisms/InstallOffer.tsx` | Red banner and install banner together, with and without the export notice, on the three tabs of four setlists |
| Course of the elevation chart | none | The course of the edition `3l-lepin-2027`, read from production, beside the test course |

## Assertions

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| 01b | Behaviour 1 | On the four screens the standard marks *fits*, and at 375 by 540, no page, sheet, dialog or form scrolls, down or sideways (Pragma, setlist page) | Opened 95 states with and without the install banner, then 36 after the export notice had left or once the network was back with the server not answering | Only a list scrolls. The page of a one-song setlist is 540 px in 540 and 650 in 650 under every banner. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-1405/01-one-song-540.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-1405/01-one-song-650.png` | PASS |
| 02c | Behaviour 2 | A list that scrolls shows at least two whole rows at 375 by 540, or one when a row is taller than half the list (Pragma, setlist page) | Counted whole rows on the three tabs in the same states | At least one whole song everywhere, and two where the rule asks for two, also at 375x553 and 390x650. The tightest is "Ma partie" of the 16-song setlist: its first song, its note and its line are whole above the buttons. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-1405/02-whole-song-540.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-1405/02-first-song-of-my-part.png` | PASS |
| 03a | Behaviour 3 | Nothing visible or doable at 375 by 667 disappears at 375 by 540, but for what a row says, and nothing is cut or covered (Pragma, setlist page) | Compared the texts and controls seen at both heights in 95 states | Nothing lost between the two heights. A notice takes the place of the line "16 morceaux · 1 h 01" and of "12 absents de Spotify" at both, as the spec now says, and both come back after it. The vote stays. In the mouse-driven captures, the focus ring of "…" is cut at its top under the red banner at 375x540. A tap draws no ring. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-1405/03-notice.png` | PASS |
| 05b | Behaviour 5 | A screen looks the same as before at 375 by 667 and at 1280 by 720, unless a row says otherwise (elevation chart of Last Loop Lépin) | Compared the chart of the home page, the live and the archives with main at d6369d61f, and read the styles of the discs in light and dark | The letters have their typeface back, Instrument Sans. The altitudes at 11 px on the left and the discs of 24 px are stated (`https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-1405/05-llp-chart-1280.png`). In light mode the letters of the discs go from white to cream, which no line says. `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/screens-fit-safari-1798221087/docs/features/meta/screens-fit-safari/validation/visual-validation-2026-12-26-1405/05-llp-disc-letters.png` | FAIL |
| 05c | Behaviour 5 | The same, for the setlist page of Pragma | Compared 95 states with main at d6369d61f, pixels and boxes | Only what the spec states differs: long names, the line-up that scrolls alone, and on a phone the notice in place of the number of songs and of "absents de Spotify". At 1280x720 a notice removes nothing. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-1405/05-pragma-667.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-1405/05-pragma-1280.png` | PASS |
| 18 | Edge | The behaviours hold in English (Pragma, setlist page) | Ran the 95 states in English at 375x540 and 375x667, then the 36 others with the install banner | No page scrolls, and each list shows its whole songs. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-1405/18-english.png` | PASS |
| D8 | Seen | Last Loop Lépin: the curve of the elevation chart runs into the altitudes | Measured the gap between the curve and each altitude at eight sizes, on the home page, the live and the archives, with the test course and with the real course of 2027 | The gap is never under 3.8 px, and no altitude is cut. On the live, the disc of a runner at the start of a loop hides at most 3 % of the letters of "400 m". `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-1405/D8-curve-540.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-1405/D8-curve-667.png` | PASS |
| I7a | Invariant | pragma, no scroll but one list or a text viewer: setlist page | Same captures as row 01b, and `screens.ts` on the line-up of three setlists and on the two other tabs of the one-song setlist | `screens.ts` prints "scrolls nowhere but through one list" at the four sizes on the five pages. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-1405/I7a-one/375x553.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-1405/I7a-vote/375x553.png` | PASS |

## Notes

- **05b.** Last Loop Lépin, live, tab "Dénivelé", light mode, measured at 1280x720. The letters in the discs of the runners are `rgb(240, 236, 226)`, the cream of the page, where main draws them `rgb(255, 255, 255)`. In dark mode both builds draw `rgb(20, 24, 18)`. The spec names the size of the discs, not the colour of their letters. Either the letters go back to white, or the spec says it. The run of 12:43 reported only the typeface of these letters.

## Verdict: FAIL
