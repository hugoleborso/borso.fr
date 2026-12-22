# Visual validation — Every board screen fits in one glance

- Continues: [`visual-validation-2026-12-22-1957.md`](visual-validation-2026-12-22-1957.md)
- Spec: [`../spec/spec.md`](../spec/spec.md)
- Dev URL: http://localhost:5173/
- Run at: 2026-12-22T21:56:18+00:00
- Tooling: agent-browser 0.45.0

Row checked: D15 of the report above. The assertion is the defect, and PASS means it is gone. D16 is a defect seen while checking it, at a height behaviour 6 does not list.

The run was at commit `ab85c553d`. "All sizes" are the 16 cases of the report above: the seven of behaviour 6 with their insets, 667×375, and the four installed iPhone sizes with the top inset at 0 and still counted.

## Assertions

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| D15 | Seen (earlier report) | With no band, the crown *Majesté* tosses goes up behind the name *Borsouvertures* and blurs the foot of its letters | Signed out, 30 right answers of today in the browser's own store, so the app chooses the proud mood. Step the arrival and the toss every 20 ms over 7 s, four coaches at all sizes, and take the highest edge of the white outline. At 844×390, 667×375 and 375×647 with a 20 px inset, also film 9 s live, and compare the pixels of the name with the coach shown and hidden. Then the five other moods, four coaches, all sizes | Gone at all sizes. At its highest the tossed crown stays 16 px under the box of the name at 844×390 and 667×375, and 24.5 px at 375×647, and the live run gives the same. The jump of the arrival stays 5 px and 10 px under it. No pixel of a letter changes. Over the 64 proud runs and the 320 of the other moods, the smallest gap is those 5 px. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-2140/D15-crown-loop-844x390.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-2140/D15-crown-loop-zoom-667x375.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-2140/D15-crown-loop-375x647t20.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-2140/D15-crown-arrival-zoom-844x390.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-2140/D15-crown-arrival-zoom-667x375.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-2140/D15-crown-arrival-375x647t20.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-2140/D15-live-844x390.png` | PASS |
| D16 | Seen | On a shorter phone screen, 375×553, the coach goes up behind the name *Borsouvertures* | Same method at 375×553 | The tossed crown covers the back of *Bors*, and its outline starts 30 px above the bottom of the name's box. The cream letters lose their edge on the white and yellow. The toss comes back every 2.8 s for as long as he stays. In the pixel comparison 384 pixels of the letters change at the top of the toss, and 380 at the top of the arrival. At the top of their arrival the three other coaches touch the letters too, by 182, 110 and 24 pixels. `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/intelligent-clarke-sdhghf/docs/features/borsouvertures/one-glance-screens/validation/visual-validation-2026-12-22-2140/D16-crown-loop-zoom-375x553.png`, `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/intelligent-clarke-sdhghf/docs/features/borsouvertures/one-glance-screens/validation/visual-validation-2026-12-22-2140/D16-crown-loop-375x553.png`, `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/intelligent-clarke-sdhghf/docs/features/borsouvertures/one-glance-screens/validation/visual-validation-2026-12-22-2140/D16-crown-arrival-375x553.png` | FAIL |

## Notes

- D16: 375 px is a supported width, but 553 px is under the shortest height of behaviour 6 (647 px). It is about what a small iPhone leaves inside Safari with its bars, which is an inference and was not measured on a device. He keeps the same 120 px width at 647, 600 and 553 px of height, while the space above the missions gets shorter. At 375×600 only the 0.7 s arrival of *Majesté* touches the letters (43 pixels), and the toss touches none. 390×664, 360×640 and 740×360 are clear. 320×568, under the supported width, shows the same overlap as 375×553. The commit that fixed D15 made the coach smaller on short screens, so it did not create D16 (inferred from its diff, the earlier commit was not run).
- Method of D15: for the five other moods, the mood was changed in the module the browser received. The three coaches other than *Grenadine* never pass under the name at 1280×800, so no gap exists there. The two live screenshots typed in a call, `D15-live-844x390.png` and `D16-live-375x553.png`, show the last coach of the sweep, *Bagarre*, and the page check printed nothing.

## Verdict: FAIL
