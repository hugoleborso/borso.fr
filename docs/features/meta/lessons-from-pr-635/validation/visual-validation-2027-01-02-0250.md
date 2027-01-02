# Visual validation — Friction inventory of PR #635, *Result* V1 to V6

- Spec: [`../inventory.md`](../inventory.md), section *Result*
- App: last-loop-lepin at `http://localhost:5173/`, mois-des-darons at `http://localhost:5182/`, both served as production builds
- Reviewed: cbf8977c9bc2f4a9d512874e7f809b611b378374
- Run at: 2027-01-02T02:58:15Z
- Tooling: agent-browser 0.45.1

## Test data

| Field, list or state | Bound, as the line of code that sets it, pasted with its `path:line` | Values |
|---|---|---|
| Runner name | `export const MAXIMUM_RUNNER_NAME_LENGTH = 120;` at `apps/last-loop-lepin/domain/runner-limits.core.ts:1` | « Alice », 119 characters in words (« Marie-Antoinette de la Tour du Pin … »), the same at 126, past the bound because it was written in the database, 120 W |
| Runners in Corrections | none found, the list scrolls | 4, 30 |
| Race alerts on Corrections | the refusal, and « Plus personne en course. » | each alone, both at once |
| Task title | `taskTitleLength: { minimum: 1, maximum: 80 },` at `apps/mois-des-darons/domain/input-bounds.core.ts:33` | « Faire une prise de sang », 79 characters in words (« Ranger tout le garage avec les enfants … »), 80 W |
| Task detail | `taskDetailLength: { minimum: 0, maximum: 500 },` at `apps/mois-des-darons/domain/input-bounds.core.ts:34` | none, 500 in words, 500 W |
| Pseudo of the proposer | `pseudoLength: { minimum: 2, maximum: 16 },` at `apps/mois-des-darons/domain/input-bounds.core.ts:31` | « Pantoufle », 16 W |
| Votes on the task | one per admin, no bound on admins found | 2, 3 (the seed has 3 admins), 4 |
| Refused limit | four labels, the longest is « Chaque semaine » | « Chaque jour », « Chaque semaine » |

Names, titles, the punch at 00:55, the extra votes and runners, and the manual DNFs were written with `psql` in this worktree's local databases. The race comes from the seed `top-with-dnf-candidates`, the month from `/api/__test/seed` at 17 January. Both organisers of V1 to V3 use the one organiser account of the local server, in two separate browsers.

## Assertions

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| 01 | Result V1 | The second organiser reads « Alice, 00:54 : trop tard, heure déjà corrigée. » | Both browsers open Alice at 00:55. A touch saves 00:52 in the first, then 00:54 in the second | `textContent` is equal. `https://screenshots-pr-<n>.preview.borso.fr/2027-01-02-0250/01-v1-refused-fr.png` | PASS |
| 02 | Result V1 | The field of that loop then shows 00:52 | Same, 2 s after the refusal | Field reads `00:52`. Saving 00:54 again is then accepted. Same picture | PASS |
| 03 | Result V2 | In English: « Alice, 00:54: too late, time already corrected. » | Same, with the second browser in English | `textContent` is equal. `https://screenshots-pr-<n>.preview.borso.fr/2027-01-02-0250/02-v2-refused-en.png` | PASS |
| 04 | Result V3 | One organiser saves two times in a row on one loop. Both are saved and no refusal shows | Touch save at 00:50, then at 00:49 as soon as the first has answered | Field reads 00:50, then 00:49. No alert. The database holds 00:49. `https://screenshots-pr-<n>.preview.borso.fr/2027-01-02-0250/03-v3-saved-twice.png` | PASS |
| 05 | Result V4 | The second admin reads « « Chaque jour » arrive trop tard, la limite vient de changer. », and the choice then shows « Chaque semaine » | Two admins open « Faire une prise de sang ». A touch picks « Chaque semaine » in the first, then « Chaque jour » in the second | `textContent` is equal, the checked choice is « Chaque semaine », the database holds `weekly`. `https://screenshots-pr-<n>.preview.borso.fr/2027-01-02-0250/04-v4-refused.png` | PASS |
| 06 | Result V5 | One admin picks two limits quickly. The last one stays and no refusal shows | Two touches in a row, then two picks 60 ms apart, then the same with each answer held 1.5 s. The sheet was sampled every 10 ms | The sheet showed the first pick, then the last, and never an alert. The database held the last pick each time it was read (60 ms and slow cases). `https://screenshots-pr-<n>.preview.borso.fr/2027-01-02-0250/05-v5-last-stays.png` | PASS |
| 07 | Result V6 | The longest runner name and the refusal of V1 fit on each size | `scripts/browser/screens.ts` on the refusal with « Alice », 126 characters in words and 120 W, in French, and 120 W in English. Then with 119 characters in words and 120 W, beside « Plus personne en course. » and 30 runners | « the page does not scroll » on the four sizes that must fit. At 320x568 and 667x375 every button reaches the screen by scrolling. `https://screenshots-pr-<n>.preview.borso.fr/2027-01-02-0250/06-v6-words-fr/375x553.png` | PASS |
| 08 | Result V6 | V4 fits on each size | Same script on the refusal, with 2, 3 and 4 votes | The sheet scrolls at 375x553 and 1280x720. `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-635/docs/features/meta/lessons-from-pr-635/validation/visual-validation-2027-01-02-0250/07-mois-words4-375x553.png`, `…/07-mois-words4-1280x720.png`, `…/07-mois-wide3-375x553.png` | FAIL |
| 09 | Reachability | Corrections offers a path to a new finish, and Tâches to a new task | Look for the door on each screen. The walk opens « admin, punched » and « proposal » with stubbed answers | Tab « Pointage » in 01, button « + » in 05 | PASS |
| 10 | Command | `pnpm screens last-loop-lepin` | Run with `--shots` | `[screens] last-loop-lepin: no defect on 148 screens and sheets, 3816 measures, 160 s` | PASS |
| 11 | Command | `pnpm screens mois-des-darons` | Run with `--shots` | `[screens] mois-des-darons: no defect on 205 screens and sheets, 6570 measures, 256 s` | PASS |
| 12 | Invariant | Last Loop, Corrections: no scroll except one list | Row 07 and row 10 | The list of runners alone scrolls | PASS |
| 13 | Invariant | Last Loop, Corrections: no unnecessary or long text | List the sentences at 375 px | One new sentence, the refusal: one line for « Alice », two for 119 characters in words. It says whose time was refused and why | PASS |
| 14 | Invariant | Mois des darons, task sheet: no scroll except one list | Row 08 | Same defect and same cause as row 08 | FAIL |
| 15 | Invariant | Mois des darons, task sheet: no unnecessary or long text | List the sentences at 375 px | One new sentence, the refusal, on two lines. It names the lost choice | PASS |
| 16 | Edge | The refusal of V1 in dark mode | `set media dark`, then the steps of row 01 | Text `rgb(239, 113, 102)` on `rgb(20, 24, 18)`. `https://screenshots-pr-<n>.preview.borso.fr/2027-01-02-0250/08-dark-refusal.png` | PASS |
| D1 | Seen | A time typed while the previous save is in flight is erased in silence | Hold the answer 3 s. Save 00:47, type 00:46 at once, wait for the answer | The field goes from 00:46 back to 00:47, with no message. `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-635/docs/features/meta/lessons-from-pr-635/validation/visual-validation-2027-01-02-0250/D1-typed-during-save.png`, `…/D1-typed-lost-after-save.png` | FAIL |
| D2 | Command | The walk holds the correction refused | Read `apps/last-loop-lepin/test/screens/screen-walk.ts` | It has « admin, correction open » and no entry with the refusal of V1 | FAIL |
| D3 | Command | The walk holds the limit refused | Read `apps/mois-des-darons/test/screens/screen-walk.ts` | It has « task, limit change » and no entry with the refusal of V4 | FAIL |
| D4 | Seen | The refusal of V1 can break before its colon | Row 07, 120 W, French, 375x553 | The last line starts with « : trop tard ». `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-635/docs/features/meta/lessons-from-pr-635/validation/visual-validation-2027-01-02-0250/D4-colon-375x553.png` | FAIL |

`…/` stands for the same folder as the first link of the row.

## Notes

- **08 and 14.** `scripts/browser/screens.ts` printed, with the refusal shown:
  - 79-character title in words, 500-character detail, 4 votes, 375x553: `scrolls down: 477 px in 468 px, 176 px of it one list`.
  - The same at 1280x720: `scrolls down: 615 px in 596 px, 176 px of it one list`.
  - Title of 80 W, 3 votes, 375x553: `scrolls down: 446 px in 438 px, 132 px of it one list`.

  The same sheets without the refusal do not scroll (`07-mois-words4-no-refusal-375x553.png`), so the refusal's own lines cause it. The list of votes is under half the sheet, so the script does not count it as the one list. « Faire une prise de sang » with 4 votes fits, and so do 2 and 3 votes with the title in words. The walk passes because its task has 8 votes, and its list is long enough to be the one that scrolls.
- **D1.** The button is disabled during the save, but the field stays editable. `CorrectionPanel.tsx` now gives `PunchTimeField` the key `punch.finishedAt`, so the field is rebuilt when the save answers. The branch adds that key. This is V3 on a slow network: the second time has to be typed again. At normal speed it was not seen. I did not run `main` to compare.
- **D2 and D3.** Both states were measured by hand here. Row 08 shows what an entry with the refusal and 4 votes would catch.
- **D4.** Seen only with 120 W. The sentence has an ordinary space before its colon, so any name of the right length can do it. The French files of both apps use ordinary spaces everywhere, so this is the smallest of the four defects.

## Verdict: FAIL
