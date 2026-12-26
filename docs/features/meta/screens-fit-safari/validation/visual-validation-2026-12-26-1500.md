# Visual validation — Every screen fits in Safari on a small phone

- Spec: [`../spec/spec.md`](../spec/spec.md)
- App: last-loop-lepin, at http://localhost:5173, as a production build of 8d476ff68
- Run at: 2026-12-26T14:31:41Z
- Tooling: agent-browser 0.45.1
- Continues: [`visual-validation-2026-12-26-1405.md`](visual-validation-2026-12-26-1405.md)

## Test data

The data is the test course and runners of [`visual-validation-2026-12-26-1405.md`](visual-validation-2026-12-26-1405.md) and of the reports it continues. The scripts answer the API calls in the browser. No line is added.

## Assertions

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| 05b | Behaviour 5 | A screen looks the same as before at 375 by 667 and at 1280 by 720, unless a row says otherwise (elevation chart of Last Loop Lépin) | Compared the chart of the home page, the live and the archives with a build of main at d6369d61f, in light and dark, and read the styles of the 23 discs of the live | The letters of the 23 discs are `rgb(255, 255, 255)` in light and `rgb(20, 24, 18)` in dark, as on main, in Instrument Sans 700. The colours of the discs, rings, curve, grid and altitudes are those of main. The discs of 24 px and the altitudes at 11 px on the left are stated. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-1500/05-llp-disc-letters-light.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-1500/05-llp-disc-letters-dark.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-1500/05-llp-chart-light-1280.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-1500/05-llp-chart-dark-1280.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-1500/05-llp-chart-light-667.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-1500/05-llp-home-667.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-1500/05-llp-home-1280.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-1500/05-llp-archive-667.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-1500/05-llp-archive-1280.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-1500/05-llp-live-1280.png` | PASS |

## Notes

- **05b.** Two small differences come with the redrawn discs and were judged part of their stated size. The ring is 2 px where main scaled it with the chart (1.7 px at 1280x720, 1.0 px at 375x667), and the shadow is a little wider and softer. The discs of the map keep the colour, typeface and size they have on main, in light and dark.

## Verdict: PASS
