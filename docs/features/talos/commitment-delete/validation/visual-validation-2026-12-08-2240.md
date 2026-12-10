# Visual validation — Delete a commitment

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Dev URL: http://localhost:5180/
- Run at: 2026-12-08T22:47:40Z
- Tooling: agent-browser 0.41.2

Every row ran at 375 × 812. Tap rows used `scripts/phone.sh touch`, which reported `isRealTouch: true` each time. Long presses used a CDP `Input.dispatchTouchEvent` hold of 750 ms (the app's `LONG_PRESS_DELAY_MS` is 450). The sheet's state was read during the hold and after the lift. `scripts/browser/broken-images.sh` passed after each screenshot it was run on.

Rows added to the local `talos_dev` database through `psql` for this run:

- Commitments `engagements/2026-12-20-vv-page`, `-21-vv-list`, `-22-vv-await` (eux->moi), `-23-vv-fail`, `-24-vv-direct`, and one with a long title and slug, `engagements/2026-12-25-vv-long-x…`.
- Two relations on `vv-page`, one from it and one to it.
- One todo, `vvtodo0001` « VV todo liee », linked to `vv-page`.

The leftover `vv-fail` row and `vvtodo0001` were removed at the end.

## Assertions

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| 01 | PWA | The commitment page (`/commitments/<path>`) shows a « Supprimer » button | Open `vv-page` from the Engagements list | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-08-2240/02-commitment-page.png`. The snapshot has `button "Supprimer"` | PASS |
| 02 | PWA | …styled like the todo page's | Compare the button's class and computed style with the one on `/todos/vvtodo0001` | Identical `className` (`… bg-transparent border border-transparent active:bg-sunk min-h-11 px-4 text-danger`), colour `rgb(124, 29, 44)`, 15px/600, 132 × 44, trash icon on both. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-08-2240/19-todo-page-delete-reference.png` | PASS |
| 03 | PWA | A tap shows an inline confirmation « Supprimer cet engagement ? », with « Supprimer » and « Annuler » | `phone.sh touch 'text=Supprimer'` on `vv-direct`, and a click on `vv-page` | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-08-2240/03-inline-confirm.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-08-2240/05-direct-confirm-touch.png`. Text is verbatim | PASS |
| 04 | PWA | …the same confirmation the draft card uses | Open the inline confirmation on a Décider › Brouillons card and compare its markup | Both use a muted caption question, an outlined danger « Supprimer » and a quiet « Annuler », with identical button classes. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-08-2240/20-draft-card-confirm-reference.png` | PASS |
| 05 | PWA | « Annuler » dismisses the confirmation without deleting | Click « Annuler » | The snapshot is back to one « Supprimer ». `select count(*) … vv-page` = 1 | PASS |
| 06 | PWA | Confirming deletes the commitment and goes back | From `/commitments`, open `vv-page` and confirm | URL = `http://localhost:5180/commitments`. The row is gone from the list and the database. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-08-2240/04-after-confirm-page.png` | PASS |
| 07 | PWA | Goes back (to whatever screen is behind) | From `/todos` « Par sujet », open an awaited commitment and confirm | URL = `http://localhost:5180/todos`, toast « Engagement supprimé ». `https://screenshots-pr-<n>.preview.borso.fr/2026-12-08-2240/24-back-to-todo-after-delete.png` | PASS |
| 08 | PWA | A page opened directly, with no screen behind it, lands on « Engagements » | Fresh `open` of `/commitments/engagements/2026-12-24-vv-direct`, then two real taps (Supprimer, Supprimer) | URL = `http://localhost:5180/commitments`, heading « Engagements ». `https://screenshots-pr-<n>.preview.borso.fr/2026-12-08-2240/06-direct-lands-engagements.png` | PASS |
| 09 | PWA | In « Engagements », the long-press action sheet offers « Supprimer » | Touch-hold on « VV liste a supprimer » | During the hold and after the lift the sheet reads `Discuter · Ouvrir · Supprimer`, so the lift did not close it. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-08-2240/07-list-action-sheet.png` | PASS |
| 10 | PWA | …as a todo row's sheet does | Touch-hold a todo row for reference | The todo sheet has the same layout, with « Supprimer » as the last action. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-08-2240/22-todo-row-sheet-reference.png` | PASS |
| 11 | PWA | Selecting it opens a second sheet titled « Supprimer cet engagement ? » whose single action is « Supprimer » | Real tap on « Supprimer » in the sheet | `[role=dialog]` text = `Supprimer cet engagement ? / engagement: engagements/2026-12-21-vv-list / Supprimer`. One action only. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-08-2240/08-second-sheet.png` | PASS |
| 12 | PWA | Closing it cancels | Real tap on the « Fermer » scrim | No dialog, the row is still listed, and the database count = 1. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-08-2240/09-second-sheet-closed.png` | PASS |
| 13 | PWA | In the awaited commitments of Todo « Par sujet », the long-press sheet offers « Supprimer » | Touch-hold on « VV attendu a supprimer » under « Par sujet » | The sheet reads `Discuter · Ouvrir · Supprimer`. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-08-2240/13-par-sujet-action-sheet.png` | PASS |
| 14 | PWA | …second sheet « Supprimer cet engagement ? » with « Supprimer », from « Par sujet » | Tap « Supprimer » | Dialog text verbatim, one action. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-08-2240/14-par-sujet-second-sheet.png` | PASS |
| 15 | PWA | After deletion, the commitment leaves the lists at once (optimistic update), in « Engagements » | Confirm in the sheet with CDP network latency at 2500 ms, and read the DOM 250 ms after the tap | At 250 ms the row is gone, the count is 5 and no toast has shown yet (the request is in flight). The toast shows at 4500 ms. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-08-2240/10-list-confirm-250ms.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-08-2240/10-list-confirm-4500ms.png` | PASS |
| 16 | PWA | …and in Todo « Par sujet » | Same probe under « Par sujet » | Row gone at 250 ms, toast at 4500 ms. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-08-2240/15-par-sujet-confirm-250ms.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-08-2240/15-par-sujet-confirm-4500ms.png` | PASS |
| 17 | PWA | The commitment counts of the day overview are refetched | Read the Mémoire « Engagements » shortcut, delete an awaited commitment in-app, then come back in-app with no reload | Before = « 3 attendus · 2 dus », after = « 2 attendus · 2 dus ». `https://screenshots-pr-<n>.preview.borso.fr/2026-12-08-2240/12-memoire-counts-before.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-08-2240/16-memoire-counts-after.png` | PASS |
| 18 | PWA | A toast says « Engagement supprimé » | Text of the toast after each deletion | `textContent` = `Engagement supprimé`. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-08-2240/04-after-confirm-page.png` | PASS |
| 19 | PWA / Errors | A failure restores the list and shows an error toast | `network route "**/api/commitments/engagements/**" --abort`, then confirm the deletion of `vv-fail` | The row is listed again, the count is 4, the toast reads « Échec de la suppression » and the database row is still there. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-08-2240/17-abort-failure-250ms.png` | PASS |
| 20 | PWA / Errors | An error toast shows the API's message when there is one | Delete `vv-fail` in `psql` behind the open list, then confirm its deletion from the sheet | The API answers 404. The toast reads « Engagement introuvable. » and the row is restored. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-08-2240/18-api-404-250ms.png` | PASS |
| 21 | PWA | `DELETE /api/commitments/:path` with a path that names no commitment answers 404 | In-page `fetch('/api/commitments/engagements/2099-01-01-nexiste-pas', {method:'DELETE'})` | `404 {"error":"Engagement introuvable."}` | PASS |
| 22 | PWA | `DELETE /api/commitments/:path` deletes through `commitment.delete` with `actor: "pwa"` | `memory_event` after the page deletion of `vv-page` | `operation=commitment.delete, actor=pwa, object_type=commitment, object_id=engagements/2026-12-20-vv-page, after IS NULL` | PASS |
| 23 | API | Every relation whose `from_slug` or `to_slug` is the slug is deleted | Count relations after the UI deletion of `vv-page` (2 seeded) | `count(*)` = 0. `before.relations` has 2 entries | PASS |
| 24 | API | Every linked todo keeps living, with `commitment_slug` set to null | Todo screen after the deletion of `vv-page` | « VV todo liee » is still listed, now under « Sans sujet ». Its database `commitment_slug` is empty and `removed` = f. `before.todoIds` = `["vvtodo0001"]`. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-08-2240/11-todo-kept-sans-sujet.png` | PASS |
| 25 | PWA | Every text the feature adds goes through i18n (`fr.json`) | Compare each visible string with `fr.json` | « Supprimer », « Supprimer cet engagement ? », « Échec de la suppression » and « Engagement supprimé » equal `commitments.delete.*` and `toast.commitment-deleted`. « Annuler » is `common.cancel`. « Engagement introuvable. » is the API's message | PASS |
| 26 | Evidence | Works at 375 px on the commitment page and the action sheet | Run the right-edge overflow scan (every `body *` whose right edge passes `innerWidth`) on the page, the inline confirmation, both sheets and a long-title second sheet | Every scan returned `[]`. The long title and slug truncate inside the sheet. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-08-2240/23-long-title-second-sheet.png` | PASS |
| 27 | Edge | Dark mode keeps the confirmation legible | `set media dark` on the inline confirmation | The danger outline and the text stay distinct on the dark surface. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-08-2240/21-confirm-dark.png` | PASS |
| 28 | Edge | A keyboard accident mid-flow deletes nothing | Press Escape on the inline confirmation and on the second sheet | Nothing is deleted. Database counts stay 1 for `vv-fail` and `vv-long` | PASS |
| 29 | Reachability / Out of scope | The « Engagements » screen keeps no create path (owner decision of 2026-12-08) | Snapshot of `/commitments` | The only controls are Retour, the three filters, the rows and the nav. There is no create control, which matches *Out of scope*. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-08-2240/01-commitments-list.png` | PASS |

## Notes

- No row FAILed and none is UNVERIFIABLE.
- Two observations fall outside the spec, so they have no row:
  - Escape closes neither the first action sheet nor the « Supprimer cet engagement ? » sheet. The first sheet behaves the same way, and the spec does not name Escape as a way to close.
  - After the API 404 in row 20, the restored row stays listed even though the commitment no longer exists on the server. It stayed for at least 4.5 s, with no reload.
- Row 17 was read through the Mémoire « Engagements » shortcut. It is the only on-screen count that tracks commitments by direction. The day screen (« Jour ») shows no commitment count.
- Neither session printed a console error (`agent-browser errors`).

## Verdict: PASS
