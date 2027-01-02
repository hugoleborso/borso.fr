# Visual validation — Friction inventory of PR #635, recheck of *Result* V3, V5 and six earlier findings

- Spec: [`../inventory.md`](../inventory.md), section *Result*
- App: last-loop-lepin at `http://localhost:5173/`, mois-des-darons at `http://localhost:5182/`, both served as production builds
- Reviewed: 23cb381bd76f9f8b3751362bf0310bf8c39bf103
- Run at: 2027-01-02T03:13:46Z
- Tooling: agent-browser 0.45.1
- Continues: [`visual-validation-2027-01-02-0250.md`](visual-validation-2027-01-02-0250.md)

## Test data

The data is that of the [previous report](visual-validation-2027-01-02-0250.md), with no line added. The 79-character title, the vote points and the extra vote were written with `psql` in this worktree's local database. The fourth vote is given to « Barbecue », because the seed has 3 admins.

## Assertions

Rows keep their earlier numbers. 04 is V3 and 06 is V5.

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| 04 | Result V3 | One organiser saves two times in a row on one loop. Both are saved and no refusal shows. A time typed while the first is being saved stays in the field | Touch save at 00:50, then 00:49. Then hold each answer 4 s: save 00:47, type 00:46 during the save, wait, save | Normal speed: field 00:50 then 00:49, database 00:49, no alert. Slow: the field reads 00:46 during and after the first save, database 00:47 then 00:46, no alert. `https://screenshots-pr-<n>.preview.borso.fr/2027-01-02-0330/V3-saved-twice.png` | PASS |
| 06 | Result V5 | While a pick is being saved, the three other limits are dimmed and take no tap. The next pick is then saved, and no refusal shows | Hold the answer 5 s. Touch « Chaque semaine », touch « Sans limite » during the save, wait, touch « Sans limite » again. Then two picks 60 ms apart at normal speed | During the save the three others are `disabled` at opacity 0.4, and the touch on « Sans limite » changes nothing. The database holds `weekly`, then `unlimited` after the next pick. The quick picks end on the last one. No alert in any case. `https://screenshots-pr-<n>.preview.borso.fr/2027-01-02-0330/V5-saving.png`, `https://screenshots-pr-<n>.preview.borso.fr/2027-01-02-0330/V5-next-saved.png` | PASS |
| 08 | Result V6 | V4 fits on each size | `scripts/browser/screens.ts` on the refusal, with titles in words and of 80 W, a detail of 500 characters or none, and 2, 3 and 4 votes | The three cases that failed before now fit. The sheet still scrolls with a title of 80 W and 4 votes. `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-635/docs/features/meta/lessons-from-pr-635/validation/visual-validation-2027-01-02-0330/08-wide4-375x553.png`, `…/08-wide4-390x650.png`, `…/08-wide4-1280x720.png`, `…/08-no-detail4-375x553.png` | FAIL |
| 14 | Invariant | Mois des darons, task sheet: no scroll except one list | Row 08 | Same defect and same cause as row 08 | FAIL |
| D1 | Seen | A time typed while the previous save is in flight is kept | Row 04, slow case | `https://screenshots-pr-<n>.preview.borso.fr/2027-01-02-0330/D1-typed-during-save.png`, `https://screenshots-pr-<n>.preview.borso.fr/2027-01-02-0330/D1-typed-kept-after-save.png` | PASS |
| D2 | Command | The walk holds the correction refused | `pnpm screens last-loop-lepin --only 'correction' --shots` | `no defect on 3 screens and sheets, 84 measures, 8 s`. The pictures `admin-correction-refused-*` show the refusal | PASS |
| D3 | Command | The walk holds the limit refused | `pnpm screens mois-des-darons --only 'limit' --shots` | `no defect on 5 screens and sheets, 162 measures, 14 s`. The pictures `task-limit-refused-*` show the refusal with 8, 4 and 3 votes | PASS |
| D4 | Seen | The refusal of V1 never breaks before its colon | Refusal with a name of 120 W on the six sizes, then the name cut to each length from 1 to 120 W in the page at 375x553 | The text holds a no-break space (`%A0%3A`). No line starts with a colon at any of the 120 lengths. `https://screenshots-pr-<n>.preview.borso.fr/2027-01-02-0330/D4-longest-375x553.png` | PASS |

`…/` stands for the same folder as the first link of the row.

The refusals of V1 and V4 were reproduced on the way. « Alice, 00:54 : trop tard, heure déjà corrigée. » leaves the field at 00:52, and « « Chaque jour » : trop tard, limite changée. » leaves the choice on « Chaque semaine ». In both, saving again is accepted.

## Notes

- **08 and 14.** What `scripts/browser/screens.ts` printed with the refusal shown, a title of 80 W, a proposer of 16 W and 4 votes:

  | Detail | Size | With the refusal | Without it |
  |---|---|---|---|
  | 500 W | 375x553 | 470 px in 438 px | 442 px in 438 px |
  | 500 W | 390x650 | 512 px in 489 px | fits |
  | 500 W | 1280x720 | 593 px in 571 px | fits |
  | none | 375x553 | 442 px in 438 px | fits |

  At 375x553 with a detail, the button « C'EST FAIT » is cut at the bottom (`08-wide4-375x553.png`). That sheet already scrolls by 4 px without the refusal, so the refusal is not its only cause. The other three scroll because of the refusal's line.

  These cases fit: the 79-character title in words with 2, 3 and 4 votes, and the 80 W title with 2 and 3 votes. At 320x568 and 667x375, which may scroll, every control reaches the screen.

  The seed has 3 admins, and the earlier report found no bound on their number. I did not read how many admins production has.
- **D3.** The walk has the refusal with 4 votes and does not find row 08. Its longest title for that task takes two lines at 375 px, where 80 W takes four.

## Verdict: FAIL
