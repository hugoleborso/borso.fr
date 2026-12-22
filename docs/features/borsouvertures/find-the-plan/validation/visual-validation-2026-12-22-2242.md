# Visual validation — Find the plan, not the next move

- Continues: [`visual-validation-2026-12-22-2213.md`](visual-validation-2026-12-22-2213.md)
- Spec: [`../spec/spec.md`](../spec/spec.md)
- Dev URL: http://localhost:5173/
- Run at: 2026-12-22T22:54:41+00:00
- Tooling: agent-browser 0.45.0, and playwright for the sweep over sizes

Row D1 only, at commit `ae0e24931`, signed out. It now passes.

## Assertions

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| D1 | Seen | After an answer, the verdict leaves the brown bottom edge of the board's frame visible | Answer a strategy card, let the animations end, measure the verdict against the board, and read the pixels of the frame. Repeat on the eight training skills | The verdict starts 5 px under the squares (y 432 for a board ending at 427, at 375×667), and all 5 rows of the bottom edge are brown over the whole width of the board. So are the 5 rows of the top edge. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-2242/D1-verdict-375x667.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-2242/D1-verdict-why-375x667.png`, edge enlarged three times `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-2242/D1-frame-enlarged.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-2242/D1-verdict-768x1024.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-2242/D1-verdict-844x390.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-2242/D1-verdict-1280x800.png` | PASS |

## Notes

None, the only row passes.

## Checks behind the PASS row

- Sweep: 1200 measures, 0 failure. They are 5 verdicts in each of the 8 training skills, in French and English, at 15 screen sizes with their insets, the seven of one-glance-screens and the four installed-app heights included. The sweep reached its verdicts with *Montrer*. Two right answers were checked by hand at 375×667.
- The verdict lost 5 px of height, so I checked that its content still fits. In the sweep, no part of it overlaps another, leaves the panel or passes the edge of the screen.
- The right reason and explanation of all 46 strategy cards, in both languages, were written into a live verdict that shows its points, at 375×667, 375×647, 375×812 and 430×932. The smallest gap between the text and the button is 11 px. The longest plan name with an overlong explanation also fits, at 375×647 with a 20 px inset: `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-2242/D1-longest-text-375x647.png`. These texts were placed by script, not reached by playing.
- Not checked: the entrance animation of the verdict frame by frame, and the coach's sky, which the same commit changes and which belongs to another report.
- Data added: answers in the browser's own store. Nothing was written to the local database.

## Verdict: PASS
