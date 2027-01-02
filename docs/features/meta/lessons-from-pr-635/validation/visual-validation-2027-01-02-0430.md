# Visual validation — Friction inventory of PR #635, recheck of the disabled look of « CORRIGER »

- Spec: [`../inventory.md`](../inventory.md), section *Result*
- App: last-loop-lepin at `http://localhost:5173/`, served as a production build
- Reviewed: 44261e032db0fcaad0e61c3387886da942a4c80d
- Run at: 2027-01-02T03:53:20Z
- Tooling: agent-browser 0.45.1
- Continues: [`visual-validation-2027-01-02-0400.md`](visual-validation-2027-01-02-0400.md)

## Test data

The data is that of the [first report](visual-validation-2027-01-02-0250.md), with no line added. Alice's loop 1 was set to 00:55 with `psql` before each case. Answers to writes were held in the page for 6 to 15 s. For the lost answer, the write reached the server and the page then got a network error in place of the answer.

## Assertions

In French, at 375x553 with real touches and at 1280x720 with mouse clicks. Each result below held on both sizes. Only D5, V1 and V3 were rechecked.

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| D5 | Seen | Last Loop, Corrections: a button that takes no tap does not look like one that does | Save 00:47 with the answer held 12 s. Read the style of « CORRIGER » before, during and after. Press it again during the save | Before: enabled, opacity 1, cursor `pointer`. During: `disabled`, opacity 0.5, cursor `not-allowed`, and the second press sends no write. « ANNULER » beside it stays at opacity 1. After: enabled, opacity 1, `pointer`. The button keeps its place and size. `https://screenshots-pr-<n>.preview.borso.fr/2027-01-02-0430/D5-375x553-during.png`, `https://screenshots-pr-<n>.preview.borso.fr/2027-01-02-0430/D5-375x553-after.png`, `https://screenshots-pr-<n>.preview.borso.fr/2027-01-02-0430/D5-1280x720-during.png`, `https://screenshots-pr-<n>.preview.borso.fr/2027-01-02-0430/D5-1280x720-after.png` | PASS |
| V1 | Result | « The first saves 00:52. The second saves 00:54 and reads « Alice, 00:54 : trop tard, heure déjà corrigée. », and the field of that loop then shows 00:52, even if another time was typed meanwhile. » | Two sessions open Alice at 00:55. One saves 00:52, the other 00:54. Repeat with 00:30 typed while the refusal is held | `PUT 409`, alert text equal to the spec's, field 00:52, database 00:52, in both cases. « CORRIGER » is dimmed while the answer is held and works again after the refusal. `https://screenshots-pr-<n>.preview.borso.fr/2027-01-02-0430/V1-375x553-refused.png`, `https://screenshots-pr-<n>.preview.borso.fr/2027-01-02-0430/V1-1280x720-refused.png` | PASS |
| V3a | Result V3 | « One organiser saves two times in a row on one loop. Both are saved and no refusal shows. A time typed while the first is being saved stays in the field. » | Save 00:47, type 00:45 during the save, wait, save | The field keeps 00:45 during and after the first save. Database 00:47, then 00:45. Two `PUT 200`, no alert. `https://screenshots-pr-<n>.preview.borso.fr/2027-01-02-0430/V3-375x553-second-saved.png`, `https://screenshots-pr-<n>.preview.borso.fr/2027-01-02-0430/V3-1280x720-second-saved.png` | PASS |
| V3b | Result V3 | « A runner closed and opened again during the save takes no time until it ends. » | Save 00:47, close and reopen Alice (by a scripted click, not a touch), type 46, wait | Time and « CORRIGER » are both at opacity 0.5, the time is `aria-disabled`, and typing 46 leaves 00:47. Both work again after the answer. `https://screenshots-pr-<n>.preview.borso.fr/2027-01-02-0430/V3-375x553-reopened.png`, `https://screenshots-pr-<n>.preview.borso.fr/2027-01-02-0430/V3-1280x720-reopened.png` | PASS |
| V3c | Result V3 | « When the answer to the first save is lost, the second is refused and the field shows the first » | Save 00:47 and lose the answer, then save 00:45 | First « Pas de connexion. Réessaie. », database 00:47. Then `PUT 409`, « Alice, 00:45 : trop tard, heure déjà corrigée. », field and database 00:47. `https://screenshots-pr-<n>.preview.borso.fr/2027-01-02-0430/V3-375x553-lost-then-refused.png`, `https://screenshots-pr-<n>.preview.borso.fr/2027-01-02-0430/V3-1280x720-lost-then-refused.png` | PASS |

The page never grew past its window in these states, `scrollHeight` 553 in 553 and 720 in 720. `pnpm screens last-loop-lepin --only correction` prints `no defect on 3 screens and sheets, 84 measures, 5 s`. `agent-browser errors` is empty.

## Notes

No row failed or was left unverifiable.

- Question: should the server sort the runners of Corrections? `listRunnersForEdition` in `runner.repository.ts` has no `ORDER BY`. A `psql` update of mine on the `runners` table sent Alice from first to last in the list. I then dropped that update and reran the 1280x720 cases it had spoiled. In the code I read, the application updates a runner's row only in the transaction that confirms the runner, so I found no way for a user to cause it. I did not test the order on the production database.

## Verdict: PASS
