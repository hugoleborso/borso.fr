# Visual validation — The author of a task deletes it while it is at the vote

- Spec: [`../spec/spec.md`](../spec/spec.md)
- App: mois-des-darons, at http://localhost:5182/ (production build, commit a1751d81e)
- Run at: 2026-12-26T23:41:38Z
- Tooling: agent-browser 0.45.1

## Test data

> *Created through the API with the scripts of the run's `work_dir` (`rows.mjs`, `flow.mjs`, `refusals.mjs`, `matrix.mjs`, `d1.mjs`, `d3.mjs`, `more.mjs`, `more2.mjs`, `empty.mjs`, `list.mjs`). Each takes the URL, the session name and the evidence folder as arguments. `psql` on the local database did two things no route does: it moved the vote end of one task, and it cleared the sign-in attempt count my scripts had filled.*

| Field, list or state | Bound, and the file that holds it | Values |
|---|---|---|
| Task title | 80, `apps/mois-des-darons/domain/input-bounds.core.ts` | short; 80 characters of ordinary words; `WWWWWWWW ` repeated to 80 characters; 80 W unbroken; « Lire 📚 https://exemple.fr/… » to 80 |
| Task detail | 500, optional, same file | none; 500 characters of words, of `WWWWWWWW `, of W unbroken, of emoji and web addresses |
| Pseudo of the author | 16, same file | « Barbecue » (member), 16 W (admin) |
| Vote points | 1 to 100, same file | 100 by another admin, empty field sent |
| Limit | four values, `domain/task-limit.core.ts` | `once`, `weekly` |
| Vote state | `domain/task-status.core.ts` | no vote; points voted (« 23 h »); adopted; discarded; ends while the question is open |
| Month | `domain/competition-phase.core.ts` | before; over, through the test clock |
| « Au vote » list | none | empty, one task, about 40 tasks |
| Errors on the sheets | `refusal` in `site/src/i18n/fr/common.json` | vote field error; vote failure; limit failure; both failures at once; deletion refused with `vote-closed`, `competition-over`, `task-not-found`, no network |

## Assertions

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| 01 | Behaviour 1 | The author of a `voting` task deletes it, and it leaves the list of every member | Barbecue taps the bin, then `Supprimer`; Pantoufle opens the list before and after a deletion | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2324/07-after-deletion-375x812.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2324/01-other-member-before.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2324/01-other-member-after.png` | PASS |
| 02 | Behaviour 2 | Votes already cast do not prevent it, points or refusal | Delete a task holding one points vote and one refusal | `DELETE` = 204, absent from the lists of the author, an admin and a member | PASS |
| 03 | Behaviour 3 | An adopted or discarded task is never deleted, the author gets `vote-closed` | Open an own adopted and an own discarded task; send the `DELETE` of each | No button: `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2324/07-no-button-adopted-own.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2324/07-no-button-discarded-own.png`; both answers = `vote-closed` | PASS |
| 04 | Behaviour 4 | Nobody else deletes it, an admin included, whatever the status | Open another author's task as a member and as an admin; send the `DELETE` on voting, adopted and discarded tasks | No button: `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2324/07-no-button-other-author-voting.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2324/07-admin-other-author-375x812.png`; answers = 403 `task-not-owned` | PASS |
| 05 | Behaviour 5 | After the end of the month nothing is deleted, `competition-over` | Test clock on 1 February, then confirm a question opened before | « Le mois est terminé. », `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2324/08-month-over-375x812.png`; API = 409 `competition-over` | PASS |
| 06 | Behaviour 6 | A vote and a deletion sent together run one after the other | 30 pairs of vote and deletion, 30 pairs of second refusal and deletion, sent together | First 30: 8 votes first, 22 deletions first with the vote answered `task-not-found`. Last 30: 2 deletions answered `vote-closed`, 28 votes answered `task-not-found`. No other answer, and 0 orphan row in `task_vote` | PASS |
| 07a | Behaviour 7 | The detail shows a `Supprimer cette tâche` icon button to its author while the vote is open and the month is not over | Open an own task at the vote; reopen it with the clock after the month | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2324/07-detail-author-375x812.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2324/07-own-task-month-over-375x812.png` | PASS |
| 07b | Behaviour 7 | For an admin it steps aside while the limit choice is open | Tap `Changer la limite`, then tap it again | Button gone, then back: `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2324/07-admin-own-375x812.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2324/07-admin-limit-open-375x812.png` | PASS |
| 07c | Behaviour 7 | The sheet still fits at 375 by 540 with every error it can show | Every title and detail of the test data, with each error and with both at once, measured at 375 × 540 | No sheet scrolls at that size, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2324/inv-admin-both-errors-375x540.png`. At 375 × 553 one does, see D1 | PASS |
| 07d | Behaviour 7 | It opens the question « Supprimer cette tâche ? » with one button, `Supprimer` | Tap the bin | Text equal, one button beside `Fermer`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2324/07-question-375x812.png` | PASS |
| 07e | Behaviour 7 | Once deleted, the detail closes and the list no longer holds the task | Tap `Supprimer` | No dialog open, title absent, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2324/07-after-deletion-375x812.png` | PASS |
| 07f | Behaviour 7 | Closing the question deletes nothing | Close with `Fermer`, Escape, a press outside, and Back | The API still lists the task after each one | PASS |
| 08a | Behaviour 8 | When the deletion is refused, the question stays open and says why | Confirm after two refusals, after the month, and with the request aborted | « Le vote est clos. », « Le mois est terminé. », « Pas de réseau. Vérifie ta connexion et réessaie. »: `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2324/08-vote-closed-375x812.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2324/08-month-over-375x812.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2324/08-offline-375x812.png`. A retry once the network is back deletes the task | PASS |
| 08b | Behaviour 8 | A task already deleted from another device closes its detail, and the list no longer holds it | Delete through the API with the question open, then confirm | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2324/08-gone-elsewhere-375x812.png` | PASS |
| 09a | Behaviour 9 | An assistant deletes with `delete_task`, by identifier or exact title, under the same rules | OAuth sign-in as Barbecue, then `tools/call` on `/mcp` | By title and by id = `deletedId`; another author's task = `task-not-owned`; adopted task = `vote-closed` | PASS |
| 09b | Behaviour 9 | Its description asks for the confirmation first, and `propose_task` no longer says a task cannot be deleted | `tools/list` | « so confirm with the user first »; « It cannot be edited, only deleted before the vote closes » | PASS |
| 10 | Reachability | The task list offers a path to create a task | Tap `Proposer une tâche`, fill the title, send | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2324/10-proposed-from-the-screen.png` | PASS |
| 11 | Edge | Deleting the last task at the vote leaves a proper empty list | Delete the only voting task on the screen | « Aucun vote en cours » and `Proposer une tâche`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2324/11-empty-list-after-last-deletion.png` | PASS |
| 12 | Edge | Keyboard, wide window and reduced motion work | Enter on the bin, Tab, Escape at 1280 × 720; reduced motion | Tab reaches `Supprimer`, Escape gives the focus back to the bin, animation = `none`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2324/07-question-1280x720.png` | PASS |
| I1 | Invariant | No scroll: task list | `screens.ts` on the list alone, with 27 tasks at the vote | « scrolls nowhere but through one list » on the four sizes that must fit, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2324/I1-list/375x553.png` | PASS |
| I2 | Invariant | No scroll: task detail | 60 states of the sheet measured on the six sizes and at 375 × 540 | One state scrolls at 375 × 553, see D1: `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/mois-des-darons-delete-own-task/docs/features/mois-des-darons/task-deletion/validation/visual-validation-2026-12-26-2324/D1-admin-caps-voted-375x553.png` | FAIL |
| I3 | Invariant | No scroll: deletion question | Measured alone and with its longest error on the same sizes, and alone with insets of 50 and 34 px | Fits everywhere, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2324/inv-question-offline-375x553.png` | PASS |
| I4 | Invariant | No unnecessary or long text: task list | List the texts of the empty and the filled list | « Aucun vote en cours », `Proposer une tâche`, the tabs, titles, limits and time left; none over one line but the titles | PASS |
| I5 | Invariant | No unnecessary or long text: task detail | List its texts | Title, « 23 h », the limit, « Proposée par … », the detail, « Points », buttons, errors of one line | PASS |
| I6 | Invariant | No unnecessary or long text: deletion question | List its texts | « Supprimer cette tâche ? », `Supprimer`, one error line | PASS |
| D1 | Seen | The admin's sheet fits at 375 × 553 with both errors | Own task titled `WWWWWWWW ` × 9 with a 500-character detail and points voted: fail a vote, open the limit, fail a limit change | The body holds 430 px in 412 px, and `Refuser` and `Voter` end at 559 px in a 553 px window: `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/mois-des-darons-delete-own-task/docs/features/mois-des-darons/task-deletion/validation/visual-validation-2026-12-26-2324/D1-admin-caps-voted-375x553.png` | FAIL |
| D2 | Seen | The question says why its button is dead when the vote ends while it is open | Open the question 45 seconds before the vote ends, and wait | `Supprimer` turns pale and disabled with no text: `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/mois-des-darons-delete-own-task/docs/features/mois-des-darons/task-deletion/validation/visual-validation-2026-12-26-2324/E1-question-after-end.png` | FAIL |
| D3 | Seen | After a task deleted elsewhere closes, one Back leaves the list, as after a normal deletion | Confirm on a task already deleted, then press Back | The address keeps `&tache=<deleted id>`, and the first Back changes nothing on the screen: `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/mois-des-darons-delete-own-task/docs/features/mois-des-darons/task-deletion/validation/visual-validation-2026-12-26-2324/D3-after-gone.png`, `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/mois-des-darons-delete-own-task/docs/features/mois-des-darons/task-deletion/validation/visual-validation-2026-12-26-2324/D3-after-one-back.png` | FAIL |

## Notes

- **I2 and D1.** Same defect, counted under the invariant and as a defect. Reproduced in three browser sessions, once with real taps. The title takes five lines (120 px of header) at 375 × 553 and three lines (77 px) at 375 × 540, so the lower window fits and the taller one does not. The same title without a points vote holds 413 px in 412 px, within the scan's tolerance of one pixel. The bin is not on the screen in this state, since the limit choice is open. I did not run `main`, so I do not know whether the sheet already scrolled there.
- **D2.** Before the end the button is live, and after it the question holds only a pale `Supprimer`. The same closed vote, met by pressing the button, shows « Le vote est clos. » (row 08a).
- **D3.** After a normal deletion the address is `?ecran=taches&vue=au-vote`, and one Back goes to the previous screen. After the deletion elsewhere, the first Back only drops `tache` from the address, and a second one is needed. Opening and closing another task also comes back to the address of the deleted one.
- The insets of 50 and 34 px were measured on the question and on one short detail only, because the setting is lost at each page load. No other sheet was measured with them.

## Verdict: FAIL
