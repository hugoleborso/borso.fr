# Visual validation — The author of a task deletes it while it is at the vote

- Spec: [`../spec/spec.md`](../spec/spec.md)
- App: mois-des-darons, at http://localhost:5182/ (production build, commit b4650c102)
- Run at: 2026-12-27T00:07:59Z
- Tooling: agent-browser 0.45.1
- Continues: [`visual-validation-2026-12-26-2346.md`](visual-validation-2026-12-26-2346.md)

## Test data

The data is the *Test data* section of [the first report](visual-validation-2026-12-26-2324.md), with the line [the second one](visual-validation-2026-12-26-2346.md) adds, created again with their scripts. The states below are added, because the fix now closes the detail at each reading of the list.

| Field, list or state | Bound, and the file that holds it | Values |
|---|---|---|
| Deletion confirmed while the list is read again | none | four refresh events within 120 ms of the press, three runs |
| Task opened by its address, not from the list | none | deleted while open, and already deleted before opening |
| Another task deleted while a detail is open | none | the opened task still exists |

## Assertions

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| 07e | Behaviour 7 | Once deleted, the detail closes and the list no longer holds the task | Tap the bin, then `Supprimer`. Then the same confirmation with the list read again at that instant, three times, by a scripted click | No dialog open, title absent from the screen and from the API, address `?ecran=taches&vue=au-vote`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-0000/07-after-deletion-375x812.png`. Same address in the three refresh runs, and one Back goes to the home screen, never past it | PASS |
| 08b | Behaviour 8 | A task already deleted from another device: its detail closes as after a deletion, and the address no longer names it. The same holds when the list read again no longer has the opened task, before any press | Delete through the API with the question open, then press `Supprimer`. For the case without a press, see D4 | No dialog, title absent, address `?ecran=taches&vue=au-vote`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-0000/08-gone-elsewhere-375x812.png` | PASS |
| D3 | Seen | After confirming on a task deleted elsewhere, one Back leaves the list, as after a normal deletion | Confirm on a task still there, then on one already deleted, and press Back once each time | Both: address `?ecran=taches&vue=au-vote`, then one Back shows the home screen, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-0000/D3-after-gone.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-0000/D3-after-one-back.png` | PASS |
| D4 | Seen | A task deleted from another device closes its detail and leaves the address, when the list refreshes by itself before any press | Delete the task through the API with its detail open, wait 31 seconds, cut the network and restore it, then press Back. Done for the author with the question open, the author on the detail, and Pantoufle, another member, on the detail | All three: no dialog, address `?ecran=taches&vue=au-vote`, and the first Back shows the home screen. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-0000/D4-after-refresh-Barbecue-question.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-0000/D4-after-one-back-Barbecue-question.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-0000/D4-after-refresh-Barbecue-detail.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-0000/D4-after-refresh-Pantoufle-detail.png`. Opened by its address, the task closes the same way after a synthetic `visibilitychange`: `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-0000/D4-deep-link-after-refresh.png`. The address of a task already deleted is cleaned on opening. A task that still exists stays open when the list is read again without another one | PASS |

## Notes

No row is FAIL or UNVERIFIABLE. Only the four rows asked for were checked.

## Verdict: PASS
