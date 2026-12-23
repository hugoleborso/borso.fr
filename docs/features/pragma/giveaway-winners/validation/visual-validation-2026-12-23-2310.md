# Visual validation — The winners of a giveaway stay known, with their emails

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Dev URL: http://localhost:5174/
- Run at: 2026-12-23T22:20:59Z
- Tooling: agent-browser 0.45.0
- Continues: docs/features/pragma/giveaway-winners/validation/visual-validation-2026-12-23-2030.md

Rows checked: 30, D3 and D4, the FAIL rows of the previous report, in French and in English, at 375 x 667 and 1280 x 720. The other rows were not run again. For row 30, only the three texts changed since that report were measured again: the two removal questions and the message of a failed removal. Two concerts, with 29 and 0 synthetic sign-ups, were added to the local database and deleted at the end. The states were driven with Playwright, with touch taps at 375 px. The removal dialog and the failed removal were also shot with `agent-browser`, and no `[page-health]` or `[screen-fits]` report appeared.

## Assertions

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| 30 | Invariant | No unnecessary or long text: tab "Inscrits". | Open the removal dialog for 8 sign-ups, and make a removal fail, fr and en, both sizes | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-2310/30-remove-Jean-Baptiste-fr-375.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-2310/30-remove-Marie-Claire-en-375.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-2310/30-typed-remove-dialog-fr-375.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-2310/30-remove-Maximilienne-Alexandrine-fr-375.png` "Retirer Jean-Baptiste (jean-baptiste.lefebvre@example.com) ? Son morceau reste." takes 2 lines at 375 px. The 6 sign-ups with ordinary names take 2 lines at most, in both languages. "Retrait non confirmé. Regarde la liste avant de réessayer." takes 2 lines. The two sign-ups with a name of about 55 characters and an email of about 95 take 4 or 5 lines: the length is the fan's own data, and the dialog fits. No element passes the right edge | PASS |
| D3 | Seen | "A removal without an answer says, beside the search, that it is not confirmed, and the page reads the list again. A sign-up already gone counts as removed." | Let the server delete Fan20 and drop the answer. Delete Zoe in the database, then press "Retirer" on the row still shown. Abort the removal of Fan19, then retry with the connection back | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-2310/D3-saved-answer-dropped-fr-375.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-2310/D3-already-gone-fr-375.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-2310/D3-retry-ok-fr-375.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-2310/D3-winner-dropped-en-1280.png` Fan20: message shown, list read again (GET 200), 0 rows in the database and no row on the page. Zoe: DELETE 404, no message, no row. Fan19: DELETE 204, the message clears and the row leaves. A winner removed without an answer leaves "Gagnants 2" and the two others. Same results in the 4 runs | PASS |
| D4 | Seen | The message of a failed removal stays in sight when the list is scrolled. | Scroll to Fan19, abort its removal, read the message's box | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-2310/D4-failed-scrolled-fr-375.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-2310/D4-failed-scrolled-fr-1280.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-2310/D4-typed-failed-scrolled-fr-375.png` At 375 px, with the page scrolled by 1857 px, the message is at 219 to 259 px, 8 px under the search, with nothing over it. At 1280 px, scrolled by 1563 px, it is at 251 to 271 px, 8 px under the search | PASS |

## Notes

No FAIL or UNVERIFIABLE row.

## Verdict: PASS
