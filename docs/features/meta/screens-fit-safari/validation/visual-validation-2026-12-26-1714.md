# Visual validation — Every screen fits in Safari on a small phone

- Spec: [`../spec/spec.md`](../spec/spec.md)
- App: pragma, at http://localhost:5174, as a production build of 6d4f7e1f7
- Run at: 2026-12-26T17:30:14Z
- Tooling: agent-browser 0.45.1
- Continues: [`visual-validation-2026-12-26-1612.md`](visual-validation-2026-12-26-1612.md)

Only P4b and D11 of that report were checked again.

## Test data

The data is that of [`visual-validation-2026-12-26-1612.md`](visual-validation-2026-12-26-1612.md) and of the reports it continues, loaded with the scripts of that run. One state is added:

| Field, list or state | Bound, and the file that holds it | Values |
|---|---|---|
| Strip of a failed read over the page, `data-top-strip` | none, `apps/pragma/site/src/components/organisms/FailureNotice.tsx` | `/api/read-batch` and `/api/concert-registrations` answering 500, with the install banner |

## Assertions

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| P4b | Pragma bullet | A phone on its side, turned with a folded header or not, keeps its header whole, and the header leaves the screen with the page (320 by 568 turned to 568 by 320) | Folded three 30-song line-ups by touch at 320x568, turned to 568x320, swiped on, then back to the top. With and without the install banner. "Set au vote" and the name of 120 letters were also turned offline | The turned header has the height of the one opened on its side, 233 px, or 175 with the install banner, with the back link, the number of songs and the vote. It moves with the page, off the window once the page has scrolled past it. `https://screenshots-pr-595.preview.borso.fr/2026-12-26-1714/P4-320x568-1-folded-banner.png`, `https://screenshots-pr-595.preview.borso.fr/2026-12-26-1714/P4-320x568-4-side-top.png`, `https://screenshots-pr-595.preview.borso.fr/2026-12-26-1714/P4-320x568-4-side-top-banner.png`, `https://screenshots-pr-595.preview.borso.fr/2026-12-26-1714/P4-health-568x320.png`, `https://screenshots-pr-595.preview.borso.fr/2026-12-26-1714/D11-offline-320x568-turned.png` | PASS |
| D11 | Seen | With the install banner or "Hors ligne", turning a phone whose header is folded no longer breaks the header | Folded "Set au vote" and the name of 120 letters at 320x568, 375x553 and 375x667, turned the phone, waited 3 s, then scrolled 1 px. With the install banner, offline, with neither, and with a failed read above the install banner | In every case the header, the back link and the title have the same boxes as when the page is opened on its side, right after the turn, 3 s later and after 1 px. "Setlists" is on one line, beside the title under a banner. `https://screenshots-pr-595.preview.borso.fr/2026-12-26-1714/D11-ios-375x553-turned.png`, `https://screenshots-pr-595.preview.borso.fr/2026-12-26-1714/D11-ios-375x553-opened-on-side.png`, `https://screenshots-pr-595.preview.borso.fr/2026-12-26-1714/D11-health-553x375.png`, `https://screenshots-pr-595.preview.borso.fr/2026-12-26-1714/D11-ios-320x568-opened-on-side.png`, `https://screenshots-pr-595.preview.borso.fr/2026-12-26-1714/D11-offline-375x553-turned.png`, `https://screenshots-pr-595.preview.borso.fr/2026-12-26-1714/D11-read-ios-375x553-turned.png`, `https://screenshots-pr-595.preview.borso.fr/2026-12-26-1714/D11-read-ios-320x568-turned.png` | PASS |

## Notes

- **D11.** Since the last report, "Hors ligne" is a small label inside the header and no longer a strip above the page, so offline the header takes its layout without a banner. The strip of a failed read was tried only together with the install banner. Alone, the list did not load in the test, so there was no header to fold. The strips of a refused change were not tried.

## Verdict: PASS
