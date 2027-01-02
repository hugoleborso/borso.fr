# Visual validation — Friction inventory of PR #635, recheck of the refusal's place and of a panel reopened during a save

- Spec: [`../inventory.md`](../inventory.md), section *Result*
- App: last-loop-lepin at `http://localhost:5173/`, mois-des-darons at `http://localhost:5182/`, both served as production builds
- Reviewed: d1cc5f80271b799cc661e05bce2f816f2801b31c
- Run at: 2027-01-02T03:31:01Z
- Tooling: agent-browser 0.45.1
- Continues: [`visual-validation-2027-01-02-0330.md`](visual-validation-2027-01-02-0330.md)

## Test data

The data is that of the [first report](visual-validation-2027-01-02-0250.md), with no line added. The title of 80 W, the proposer of 16 W, the detail of 500 W and the 4 votes were written with `psql` in this worktree's local database. Alice's punch was set to 00:55 the same way. Each answer to a write was held 15 s in the page, so that the panel could be closed and reopened during the save.

## Assertions

Rows keep their earlier numbers. 04 is V3 and 06 is V5. D5 is new.

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| 04 | Result V3 | « A runner closed and opened again during the save takes no time until it ends. » Then the next time is saved with no refusal | Touch save at 00:47, touch the row of Alice twice, type 46, wait for the answer, type 00:45, touch save | Reopened at 4.3 s of 15: the field reads 00:47, `aria-disabled="true"`, opacity 0.4, and typing 46 changes nothing. After the answer it is editable. Database 00:47, then 00:45. No alert at any step. `https://screenshots-pr-<n>.preview.borso.fr/2027-01-02-0400/V3-reopened-during-save.png`, `https://screenshots-pr-<n>.preview.borso.fr/2027-01-02-0400/V3-second-saved.png` | PASS |
| 06 | Result V5 | « While a pick is being saved, the three other limits are dimmed and take no tap, even once the choice is closed and opened again. The next pick is then saved, and no refusal shows. » | Touch « Chaque semaine », touch the pencil twice, touch « Sans limite » during the save, wait, touch « Sans limite » again | Reopened at 5.7 s of 15: « Chaque semaine » is checked, the three others are `disabled` at opacity 0.4, and the touch on « Sans limite » changes nothing. Database `weekly`, then `unlimited` after the next pick. No alert at any step. `https://screenshots-pr-<n>.preview.borso.fr/2027-01-02-0400/V5-reopened-during-save.png`, `https://screenshots-pr-<n>.preview.borso.fr/2027-01-02-0400/V5-next-saved.png` | PASS |
| 08 | Result V6 | V4 fits on each size, and the refusal stands in place of « Proposée par … » | The four failing cases of the last report, with and without the refusal, on the six sizes | The four cases fit, see the table in Notes. The line « Proposée par … » is absent while the refusal shows. `https://screenshots-pr-<n>.preview.borso.fr/2027-01-02-0400/V6-wide4-refused-375x553.png`, `https://screenshots-pr-<n>.preview.borso.fr/2027-01-02-0400/V6-wide4-refused-390x650.png`, `https://screenshots-pr-<n>.preview.borso.fr/2027-01-02-0400/V6-wide4-refused-1280x720.png`, `https://screenshots-pr-<n>.preview.borso.fr/2027-01-02-0400/V6-bare4-refused-375x553.png` | PASS |
| 14 | Invariant | Mois des darons, task sheet: no scroll except one list | Row 08, then `pnpm screens mois-des-darons --only 'limit'` | Row 08, and `no defect on 6 screens and sheets, 198 measures, 14 s` | PASS |
| D5 | Seen | Last Loop, Corrections: a button that takes no tap looks like one that does | Read the style of « CORRIGER » before, during and after a save | During the save it is `disabled`, with the same colour, border, opacity 1 and `pointer` cursor as before. Beside it, the reopened time is dimmed and the button is not. `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-635/docs/features/meta/lessons-from-pr-635/validation/visual-validation-2027-01-02-0400/V3-reopened-during-save.png`, `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-635/docs/features/meta/lessons-from-pr-635/validation/visual-validation-2027-01-02-0400/D5-button-during-save.png` | FAIL |

`pnpm screens last-loop-lepin --only 'correction'` also passes: `no defect on 3 screens and sheets, 84 measures, 6 s`.

## Notes

- **08 and 14.** Height of the sheet's content in the height of its scroller, read in the page (`scrollHeight` in `clientHeight`), title of 80 W, proposer of 16 W, 4 votes:

  | Detail | Size | Last report, with the refusal | Now, with the refusal | Now, without it |
  |---|---|---|---|---|
  | 500 W | 375x553 | 470 in 438 | 435 in 435 | 434 in 434 |
  | 500 W | 390x650 | 512 in 489 | 460 in 460 | 476 in 476 |
  | 500 W | 1280x720 | 593 in 571 | 565 in 565 | 565 in 565 |
  | none | 375x553 | 442 in 438 | 409 in 409 | 408 in 408 |

  412x720 fits too, in both cases. At 375x553, « C'EST FAIT » ends at 540 px of 553. With the 500 W detail, the sheet scrolls at 320x568 and 667x375, which may scroll, and every control reaches the screen there. `scripts/browser/screens.ts` named no defect on the sheets with 2, 3 and 4 votes.
- **D5.** This is older than the branch. `main` disables the same button during a save, and no class of `button-styles.ts` changes the look of a disabled button. That file is the same on both. It is now easier to see, because the time beside it is dimmed. The style is shared, so every disabled button of Last Loop should look the same. I checked « CORRIGER » alone.

## Verdict: FAIL
