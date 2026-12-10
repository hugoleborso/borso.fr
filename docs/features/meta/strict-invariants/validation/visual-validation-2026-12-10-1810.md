# Visual validation — Strict invariants

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Dev URL: http://localhost:5173/ (last-loop-lepin, admin PIN `lastloop`)
- Run at: 2026-12-10T18:15:43Z
- Tooling: agent-browser 0.41.2

## Assertions

Behaviour 8 is the spec's only visible claim. Behaviours 1 to 7 and 9 have no screen and belong to `/technical-validation`. The last-loop-lepin part of Behaviour 7 shows on the same form, so it has a row.

Setup: the dev database had no edition. I created `lepin-2026` through Admin > Setup with a 4-point GPX file, then added runners through Admin > Runners.

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| 01 | Behaviour 8 | "The last-loop-lepin admin who gives a runner a bib another runner holds reads that the bib is taken … in en" (text) | Add Alice Martin #7, then Bruno Durand #7, UI in English | `textContent` of the error slot = `Another runner of this edition already has this bib.` (en.json `admin.runners.bib-taken`); POST `/api/admin/runners` answered 409 | PASS |
| 02 | Behaviour 8 | Same, in fr (text) | Switch Language to Français, submit Bruno Durand #7 again | `textContent` = `Un autre coureur de cette édition a déjà ce dossard.` | PASS |
| 03 | Behaviour 8 | "… instead of the slug message" | Submit a second "Alice Martin" with free bib #9 (fr) | Slug collision still shows `Un coureur avec ce slug existe déjà.`, and a bib collision never shows it (rows 01, 02). `https://screenshots-pr-<n>.preview.borso.fr/2026-12-10-1810/06-slug-taken-fr-1280.png` | PASS |
| 04 | Behaviour 8 | The admin *reads* the message, 1280 × 800, en and fr, edition with one runner | Submit the duplicate bib, measure error vs. form box, screenshot | `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/strict-invariants-17969220744624/docs/features/meta/strict-invariants/validation/visual-validation-2026-12-10-1810/03-bib-taken-en-1280.png`, `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/strict-invariants-17969220744624/docs/features/meta/strict-invariants/validation/visual-validation-2026-12-10-1810/04-bib-taken-fr-1280.png`. Error spans y 306.6 to 324.0, the `overflow-auto` form ends at y 318.1, so the line is cut in half | FAIL |
| 05 | Behaviour 8 | The admin *reads* the message, 375 × 812, edition with one runner | Same at 375 px, reproduced twice (second time after the API was stable) | `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/strict-invariants-17969220744624/docs/features/meta/strict-invariants/validation/visual-validation-2026-12-10-1810/01-bib-taken-en.png`, `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/strict-invariants-17969220744624/docs/features/meta/strict-invariants/validation/visual-validation-2026-12-10-1810/02-bib-taken-en-375-clipped.png`. Error at y 490.4 to 525.2, form ends at y 457.8 (`clientHeight` 178, `scrollHeight` 272). Nothing of the message is visible; `elementFromPoint` on it hits the runner row | FAIL |
| 06 | Behaviour 8 | The message is readable once the form box is scrolled (fr, 375) | Set the form's `scrollTop` to its end | `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/strict-invariants-17969220744624/docs/features/meta/strict-invariants/validation/visual-validation-2026-12-10-1810/05-bib-taken-fr-375-form-scrolled.png`. Text renders in the danger colour, wraps on two lines, no overflow | PASS |
| 07 | Behaviour 8, touch | A real tap on Add at 375 × 812 shows the message (edition with five runners) | `scripts/phone.sh touch 'text=Add'` for Eve Blanc #20, then Fay Noir #20 | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-10-1810/08-bib-taken-phone-tap.png`. `isRealTouch: true`, error y 500.4 to 535.2 inside a form ending at y 563.8 | PASS |
| 08 | Behaviour 7 | "two last-loop-lepin runners of one edition sharing a bib" is fixed | After the Fay Noir #20 refusal, read the local DB | `select slug,bib from runners where bib=20` → `eve-blanc|20` only; `runner_bib_claims` holds `eve-blanc|20` | PASS |
| 09 | Edge | A free bib after a refusal is accepted and the error clears | Submit Bruno Durand with free bib #11 | Runner `#11 Bruno Durand` listed, error slot gone (`errTop: null`) | PASS |
| 10 | Edge | No horizontal overflow on Admin > Runners at 375 px, en and fr | Run the right-edge scan in both locales | `[]` in both | PASS |
| 11 | Reachability | The runners list has a path to create a runner | Admin > Runners > Add form | Rows 07, 09 created runners from this screen | PASS |

## Notes

- **04, 05.** The bib-taken message is in the DOM but the admin cannot read it when the edition has few runners. The message renders inside `FORM.flex flex-col gap-3 flex-1 overflow-auto px-5 py-4`, in a card with `overflow-hidden`. With one runner registered, the form gets 178 px at 375 wide and 123 px at 1280 wide. The error line lands below that box. At 1280 it is cut through the middle of the glyphs. At 375 it is fully hidden, and the only cue is that the Add button stays put. That is the exact moment of this collision on a fresh edition, when the second runner is added. With five runners the card is taller and the message shows in full (row 07), so visibility depends on the list length. The slug-taken message shares the slot and is clipped the same way (`06-slug-taken-fr-1280.png`, measured y 306.6 to 324.0 against a form bottom of 318.1). I did not check `main` to see whether the clipping predates this branch. Either way the spec's claim that the admin "reads" the message does not hold.
- **Environment, not counted against the app.** The dev server log shows `tsx` restarting the API on a change to `api/src/runner/runner.service.ts` at 18:13:19 and 18:13:31, while `git status` stayed clean. The file's mtime is 18:13:31. Two runners created between those restarts (carla-roux #10, bruno-durand #11) got no `runner_bib_claims` row. A later dora-petit #10 was then accepted next to carla-roux #10, and one create answered `API 500` (vite proxy `ECONNREFUSED 127.0.0.1:3001`). A Stryker run and an e2e loop from another agent were running in the same checkout at that time. I deleted those rows from the local DB and re-ran rows 05, 07 and 08 against the stable server, and the refusal held each time. The cause of the file change was not probed. Both observations are in the kaizen log.
- **Not asserted.** *Out of scope* says nothing else any user sees changes. That is a negative over every screen, and a browser pass cannot prove it. Not asserted: a bib held by a runner of another edition being accepted, because a second edition would have replaced the active one.
- **Outside this spec.** Admin > Setup at 375 px clips the END date input at the card edge (scratch screenshot only). The right-edge scan was not run on that tab.

## Verdict: FAIL
