# Visual validation — Friction inventory of PR #635, recheck of Mois des darons after the ten-second limit on a refused pick

- Spec: [`../inventory.md`](../inventory.md), section *Result*
- App: mois-des-darons at `http://localhost:5182/`, served as a production build
- Reviewed: 5285c9e555a43b17597889e8d24bdad9448a492f
- Run at: 2027-01-02T03:55:08Z
- Tooling: agent-browser 0.45.1
- Continues: [`visual-validation-2027-01-02-0400.md`](visual-validation-2027-01-02-0400.md)

## Test data

The data is that of the [first report](visual-validation-2027-01-02-0250.md), with no line added. Two admins, Grand Daron and Moustache, each in a browser session of their own, in French. The limit of « Faire une prise de sang » was set back to « Une fois » with `psql` before each pass. The longest title, detail, proposer and the votes were written the same way, in this worktree's local database.

## Assertions

Rows 06, 08 and 14 keep their earlier numbers. 05 is V4. 15 is new. Every row ran at 375x553 and at 1280x720. At 375x553 each press is a real touch, at 1280x720 a mouse click, except where the row says otherwise.

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| 05 | Result V4 | « The second picks « Chaque jour » and reads « « Chaque jour » : trop tard, limite changée. » in place of « Proposée par … », and the choice then shows « Chaque semaine ». » | Both open « Changer la limite ». The first picks « Chaque semaine », then the second « Chaque jour » | Both sizes: the alert reads « Chaque jour » : trop tard, limite changée., « Proposée par » is absent, « Chaque semaine » is checked, database `weekly`. `https://screenshots-pr-<n>.preview.borso.fr/2027-01-02-0445/V4-refused-375x553.png`, `https://screenshots-pr-<n>.preview.borso.fr/2027-01-02-0445/V4-refused-1280x720.png` | PASS |
| 06 | Result V5 | « While a pick is being saved, the three other limits are dimmed and take no tap, even once the choice is closed and opened again. The next pick is then saved, and no refusal shows. » | Hold the answer 25 s, pick « Chaque semaine », close the choice, reopen it after 11 s, press « Sans limite », wait for the answer, press « Sans limite » again | Both sizes: the three others are `disabled` at opacity 0.4 before closing and after reopening, and the press changes nothing. So a save longer than ten seconds is not forgotten. Database `weekly`, then `unlimited`. No alert at any step. `https://screenshots-pr-<n>.preview.borso.fr/2027-01-02-0445/V5-reopened-375x553.png`, `https://screenshots-pr-<n>.preview.borso.fr/2027-01-02-0445/V5-reopened-1280x720.png`, `https://screenshots-pr-<n>.preview.borso.fr/2027-01-02-0445/V5-next-375x553.png`, `https://screenshots-pr-<n>.preview.borso.fr/2027-01-02-0445/V5-next-1280x720.png` | PASS |
| 08 | Result V6 | V4 fits | Read the sheet's scroller with the refusal shown, on the longest values | No scroll in any of the four cases, table in Notes. Nothing passes the side. `https://screenshots-pr-<n>.preview.borso.fr/2027-01-02-0445/V6-wide4-refused-375x553.png`, `https://screenshots-pr-<n>.preview.borso.fr/2027-01-02-0445/V6-wide4-refused-1280x720.png` | PASS |
| 14 | Invariant | Task sheet: no scroll except one list | `pnpm screens mois-des-darons --only 'limit'`, on its six sizes | `no defect on 6 screens and sheets, 198 measures, 10 s` | PASS |
| 15 | Brief | A refused pick is forgotten ten seconds after the choice is closed, and may show again before that | Close the choice after a refusal, reopen it at once, at 5 s and after 11 s. Then close the whole sheet and reopen it after 10.5 s | Both sizes: shown again at once and at 5 s, gone after 11 s with « Proposée par Pantoufle » back, and gone after the sheet was closed. Timed in the page with scripted clicks, it goes 10.02 s after closing at 375x553 and 10.03 s at 1280x720. Left open for 14 s, the refusal stays. After it is forgotten, « Chaque jour » is saved with no refusal. `https://screenshots-pr-<n>.preview.borso.fr/2027-01-02-0445/V4-closed-375x553.png`, `https://screenshots-pr-<n>.preview.borso.fr/2027-01-02-0445/forgotten-375x553.png`, `https://screenshots-pr-<n>.preview.borso.fr/2027-01-02-0445/forgotten-1280x720.png` | PASS |

No page error in either session.

## Notes

- **08.** Height of the sheet's content in the height of its scroller (`scrollHeight` in `clientHeight`), with the refusal shown:

  | Case | 375x553 | 1280x720 |
  |---|---|---|
  | Title and detail in words, 4 votes | 435 in 435 | 565 in 565 |
  | Title of 80 W, detail of 500 W, 4 votes | 435 in 435 | 565 in 565 |
  | Same, 3 votes | 391 in 391 | 521 in 521 |
  | Title of 80 W, no detail, 4 votes | 409 in 409 | 505 in 505 |

  « C'EST FAIT » ends at 540 px of 553, and at 664 px of 720 at the lowest.
- Question: the ten seconds run from the first closing and go on after a reopening. A choice reopened at 5 s shows the refusal, which then disappears 5 s later under the reader's eyes, with « Proposée par … » back in its place. This follows the stated rule, which has no line in the spec. Should a reopened refusal stay until the choice is closed again?

## Verdict: PASS
