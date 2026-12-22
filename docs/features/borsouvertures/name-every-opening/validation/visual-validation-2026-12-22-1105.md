# Visual validation — Name every opening of a played game

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Dev URL: http://localhost:5173/
- Run at: 2026-12-22T11:02:52Z
- Tooling: agent-browser 0.45.0
- Continues: docs/features/borsouvertures/name-every-opening/validation/visual-validation-2026-12-22-1055.md

Setup. Only D5, D3 and 04 were rechecked, on commit 22d7802bf. 21 games were imported signed out through the app's own Lichess form, whose request was answered by a stub. "3-line name" is `Queen's Pawn Game: Accelerated London System, Steinitz Countergambit, Morris Countergambit Accepted`. Positions are pixels from the top of the screen, before any scroll.

## Assertions

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| D5 | Seen, earlier report | At 375 px, the arrows no longer overlap the brown frame of the board | Open the 3-line name at 375 x 667, then at 375 x 812 with insets of 50 and 34 px, then at 390, 430, 600, 601 and 768 px wide | At 375 x 667 the frame ends at 494.5 and the arrows start at 497.5. The space is 3 px at every width listed. At 1280 px the arrows sit beside the board. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-1105/D5-three-lines-375x667.png`, enlarged four times `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-1105/D5-gap-zoom.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-1105/D5-three-lines-375x812-insets.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-1105/D5-three-lines-601x900.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-1105/D5-dark-375x667.png` | PASS |
| D3 | Seen, earlier report | At 375 x 667, the button bar does not cover the arrows | Touch Next at y = 540, 499 and 518, then Previous at y = 540. Repeat the measure with "Stop" and "Replay my blunders" | Arrows 497.5 to 541.5, bar from 543, no covered point on the Next arrow in the three states. The counter goes 1, 2, 3, 2 and no analysis starts. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-1105/D3-after-taps-on-arrow-edges.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-1105/D3-running-375x667.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-1105/D3-to-replay-375x667.png` | PASS |
| 04 | Behaviour 7 | A long name never moves the board or the arrows | Read the arrows on 21 games at 375 x 667, then put each of the 3,174 distinct names under them at 375 px and at 1280 px | 21 of 21 at 497.5 to 541.5. 0 of 3,174 names move the arrows at either width. The board, above the name or beside it, spans 114.5 to 489.5 with the 3-line name. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-1105/04-three-lines-1280.png` | PASS |

## Notes

- Question: at 360 x 640, below the 375 px the app and the spec promise, the bar starts at 516 and covers the last 10.5 px of the 44 px arrows. Is that width worth supporting?

## Verdict: PASS
