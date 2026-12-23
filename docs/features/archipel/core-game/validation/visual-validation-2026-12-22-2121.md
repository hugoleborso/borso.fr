# Visual validation — Friends play Archipel, an original island-settling board game, on their phones

- Continues: docs/features/archipel/core-game/validation/visual-validation-2026-12-22-2004.md
- Spec: [`../spec/spec.md`](../spec/spec.md)
- Dev URL: http://localhost:5181/
- Run at: 2026-12-22T21:32:47Z
- Tooling: agent-browser 0.45.0

Only rows 27, 30, D58 and D59 were checked, with the numbers of the report this one continues. No rendered board of the design was given and I did not open the artboards, because none of the four rows is a comparison with them.

The dev server served the branch at `092b47b6e`: `diff -rq` between its `apps/archipel` and this worktree showed only extra `art/figures/masters`, `dist` and `reports` folders. The local database held no game, so the run created nine through the API and loaded into them the positions saved by earlier runs. Buildings, walls, knights, hands, the pillage decision, the length of the rush clock and the first deadline were set with `psql`. The presses were made on the screen.

Measures are in French. Files ending in `3x` are taken at three times the pixel density. Screenshots went through a wrapper that ran the page-health hook's two checks itself, thrown errors and broken images. It found none.

## Assertions

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| 27 | Result | Bots: "They see what a human sees" | None | No screen shows what a bot reads | UNVERIFIABLE |
| 30 | Result | Account by "Google" | Read `/api/accounts/config`, then answer it with a placeholder client id through `network route` and reload `/account` | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-2121/30-account-dev-fr-375x667.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-2121/30-account-google-config-mocked-fr-375x667.png`. The dev server answers `{"googleClientId":null}` and shows no Google button. With the placeholder, « Continuer avec Google » stands above « Clé d’accès ». No sign-in can run without a real client | UNVERIFIABLE |
| D58 | Seen | The brass disc under a chosen piece is whole on the outermost corners of the board | Put colonies of Hugo on the leftmost, rightmost, top and bottom land corners. Press « Ville », press each colony, and measure the disc with its rim and its lower edge against the inner edge of the frame. Do it on the four-seat and six-seat plain boards, with city development, on three sea boards and with both expansions. With city development, also choose each city for « Rempart » and each knight for « Chevalier », and look at walled cities to pillage | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-2121/D58-chosen-disc-left-fr-375x667-3x.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-2121/D58-chosen-disc-right-fr-375x667-3x.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-2121/D58-chosen-disc-cities-fr-390x844-3x.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-2121/D58-chosen-rampart-fr-390x844-3x.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-2121/D58-walled-cities-to-pillage-fr-375x667-3x.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-2121/D58-chosen-discs-zoom.png`. No disc is cut. On the plain board at 375 x 667 the disc is 48.9 px wide and stops 0.4 px before the frame, on the left as on the right. The smallest room under a chosen city is 0.3 px, over 80 measures. Under a chosen rampart at 390 x 844 it is 0.0 px, so the disc touches the frame and stays whole. The chosen disc is still the wider one, 48.9 px against 33.9 px under a colony not chosen | PASS |
| D59 | Seen | The rush clock starts at the length the table is set to, right after each roll | Record the clock's text every 20 ms on both phones, over three rolls at the end of the clock, then over eight rolls brought forward by pressing « Fini pour ce lancer » on both phones at varied moments. Repeat the eight with the clock set to 20 s and to 45 s | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-2121/D59-clock-starts-at-30.gif`. It goes 0:01, 0:00, 0:30, 0:29. The highest number shown is 0:30, 0:20 and 0:45 for the three settings, on both screens. The first number stays 0.46 to 0.95 s, then each lasts one second and none is skipped. A 7 hides the clock while the pause shows, and it comes back at 0:30 | PASS |

## Notes

> *One bullet per FAIL or UNVERIFIABLE row, expanding what was observed and what was missing. PASS rows do not need a note. A defect is never a note: it is a `D` row. A bullet that is no row's expansion is a product question, and starts with `Question:`.*

- **27** What a bot reads is not visible in a browser. This row belongs to the technical validation.
- **30** The dev server has no Google client id. The button's place is seen, the sign-in was not run.

## Verdict: PASS_EXCEPT_UNVERIFIABLE
