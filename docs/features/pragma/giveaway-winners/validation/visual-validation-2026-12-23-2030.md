# Visual validation — The winners of a giveaway stay known, with their emails

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Dev URL: http://localhost:5174/
- Run at: 2026-12-23T20:09:05Z
- Tooling: agent-browser 0.45.0
- Continues: docs/features/pragma/giveaway-winners/validation/visual-validation-2026-12-23-1755.md

Rows checked: 30, D1 and D2 of the previous report, and every text of the tab "Inscrits" in French and in English, at 375 x 667 and 1280 x 720. The other rows were not run again. Two concerts, with 29 and 0 synthetic sign-ups, were added to the local database and deleted at the end. The states were driven with Playwright, with touch taps at 375 px. The French list, the removal dialog, the drawn list, the redraw dialog and the empty concert were also shot with `agent-browser`, and no `[page-health]` or `[screen-fits]` report appeared.

## Assertions

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| 30 | Invariant | No unnecessary or long text: tab "Inscrits". | Read every text of the tab, its dialogs and its alerts, fr and en; open the removal dialog for ordinary names and emails at 375 px | `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/serene-ptolemy-trx06m/docs/features/pragma/giveaway-winners/validation/visual-validation-2026-12-23-2030/30-remove-ordinary-Jean-Baptiste-fr-375.png` `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/serene-ptolemy-trx06m/docs/features/pragma/giveaway-winners/validation/visual-validation-2026-12-23-2030/30-remove-ordinary-Marie-Claire-en-375.png` The two sentences of the previous report are gone. The removal question takes 3 lines | FAIL |
| D1 | Seen | The removal dialog promises to keep a song only when the fan wished for one. | Open the dialog for Fan10, without a song, and Fan1, with one, fr and en, both sizes | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-2030/D1-remove-no-song-fr-375.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-2030/D1-remove-with-song-fr-375.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-2030/D1-remove-no-song-en-375.png` "Son morceau reste." and "Their song stays." show for Fan1 alone | PASS |
| D2 | Seen | On a phone, the draw button of a concert with no sign-up looks disabled. | Compare the button of the empty concert with the enabled one at 375 px, light and dark | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-2030/D2-disabled-fr-375.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-2030/D2-enabled-fr-375.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-2030/D2-disabled-dark-fr-375.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-2030/D2-enabled-dark-fr-375.png` Bolt `rgb(107, 98, 86)` against blue `rgb(45, 95, 160)`; dark, `rgb(156, 147, 133)` against `rgb(141, 178, 230)` | PASS |
| D3 | Seen | The page says a sign-up was not removed when it was, and a retry never clears it. | Let the server delete Fan20, drop the answer, then press "Retirer" again with the connection back | `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/serene-ptolemy-trx06m/docs/features/pragma/giveaway-winners/validation/visual-validation-2026-12-23-2030/D3-remove-saved-answer-dropped-fr-375.png` `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/serene-ptolemy-trx06m/docs/features/pragma/giveaway-winners/validation/visual-validation-2026-12-23-2030/D3-retry-fr-375.png` "L’inscription n’a pas été retirée.", with 0 rows for Fan20 in the database. The retry answers 404, same message, same row | FAIL |
| D4 | Seen | The message of a failed removal is out of sight when the list is scrolled. | Scroll to Fan19 at 375 x 667, abort its removal | `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/serene-ptolemy-trx06m/docs/features/pragma/giveaway-winners/validation/visual-validation-2026-12-23-2030/D4-remove-failed-scrolled-fr-375.png` The alert's top is at -1640 px. The row returns with no word on the screen | FAIL |

## Notes

- **30, removal question.** At 375 px, "Retirer Jean-Baptiste (jean-baptiste.lefebvre@example.com) du concert et du tirage ? Son morceau reste." takes 3 lines, over the limit of two. In English 3 of the 4 ordinary sign-ups tried take 3 lines: "Remove Marie-Claire (marie-claire.dubois@example.com) from the concert and the draw?", the same for Jean-Baptiste, and for "Camille (camille.martin@example.com)" with "Their song stays.". With a 55-character name and a 98-character email it takes 6 lines, and the dialog still fits. The title "Retirer" and the button "Retirer" already say the verb the question repeats.
- **30, texts that pass.** Each takes two lines at most at 375 px and says something the screen does not say elsewhere.
  - Redraw dialog: "Les gagnants actuels perdent leur place." / "The current winners lose their place.", 1 line, without "Continuer ?".
  - Draw already made: "Le tirage était déjà fait." / "The draw was already made.", 1 line, without "Voici les gagnants.". The server answered 409.
  - Draw not confirmed: "Tirage non confirmé. Regarde les gagnants avant de réessayer." / "Draw not confirmed. Look at the winners before trying again.", 2 lines.
  - Removal failed: "L’inscription n’a pas été retirée. Vérifie la connexion et réessaie." / "The registration was not removed. Check the connection and try again.", 2 lines. Its length passes; D3 covers its truth.
  - No sign-up: "Personne n'est encore inscrit." / "Nobody has signed up yet.", 1 line.
  - No match: "Personne ne correspond à « zzz »." / "Nobody matches “zzz”.", 1 line. It reaches 3 lines only when the member types about 70 characters.
  - Labels: "Prénom ou email" / "Name or email", "Gagnants 3" / "Winners 3", "Gagnant" / "Winner", "Tirer au sort 3 gagnants" / "Draw 3 winners", "Tirer à nouveau" / "Draw again", "Annuler" / "Cancel", "Retirer" / "Remove", "Aimerait entendre …" / "Would love to hear …". The line "Vient pour …" / "Coming for …" was not drawn, because no sign-up of this run named a member.
  - No element passes the right edge in any of these states, in either language, at either width.
- **D3, removal saved without an answer.** The draw reads the list again after such a failure, and the removal does not. The row was still there 4 seconds later. The case is the one behaviour 8 describes for a draw. The spec does not name it for a removal.
- **D4, message out of sight.** The draw's message sits in the pinned area under the button and stays visible. The removal's message sits at the top of the list and scrolls away with it.

## Verdict: FAIL
