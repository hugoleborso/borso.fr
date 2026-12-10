# Visual validation — Strict invariants

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Dev URL: http://localhost:5173/ (last-loop-lepin, admin PIN `lastloop`)
- Run at: 2026-12-10T18:20:32Z
- Tooling: agent-browser 0.41.2

Behaviours 1 to 7 and 9 concern documentation, tests, data rules and a stop hook, and have no screen. Behaviour 8 is the only claim a browser can show. The rows below cover it.

## Assertions

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| 01 | Behaviour 8 | "The last-loop-lepin admin who gives a runner a bib another runner holds reads that the bib is taken, in […] en, instead of the slug message." | Admin > Runners, English, add "Bob Dupont" with bib 7 (held by Alice Martin) | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-10-1818/01-bib-taken-en.png`; text present: "Another runner of this edition already has this bib." | PASS |
| 02 | Behaviour 8 | Same claim, in fr | Switch the language to Français, submit "Bob Dupont" with bib 7 again | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-10-1818/02-bib-taken-fr.png`; text present: "Un autre coureur de cette édition a déjà ce dossard." | PASS |
| 03 | Behaviour 8 (edge) | The slug message stays for a real slug clash with a free bib | Submit "Alice Martin" with free bib 99, fr | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-10-1818/03-slug-taken-fr.png`; text present: "Un coureur avec ce slug existe déjà." | PASS |
| 04 | Behaviour 8 (edge) | A bib and a slug both taken at once | Submit "Alice Martin" with bib 7, fr | Text present: "Un coureur avec ce slug existe déjà." (the bib message does not show) | UNVERIFIABLE |
| 05 | Behaviour 8 / 375 px rule | The bib-taken message fits at 375 px, fr | Viewport 375 × 812, submit "Bob Dupont" bib 7 | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-10-1818/04-bib-taken-fr-375.png`; elements past the right edge = `[]` | PASS |
| 06 | Behaviour 8 / 375 px rule, keyboard | The bib-taken message fits at 375 px in en, from a clean form submitted with Enter | Reload, sign in again, Runners, fill "Bob Dupont" bib 1 (held by Zed Test), press Enter | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-10-1818/05-bib-taken-en-375-enter.png`; text "Another runner of this edition already has this bib."; elements past the right edge = `[]` | PASS |
| 07 | Behaviour 8 (edge) | A refused bib leaves no runner behind | After four refused submits, reload and sign in again, read the runner list | List text: count "2", `#7 Alice Martin`, `#1 Zed Test` only | PASS |
| 08 | Reachability | The Runners screen offers a path to create a runner, and a free bib creates one | Submit "Bob Dupont" with free bib 42 | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-10-1818/06-free-bib-created.png`; list count "3", `#42 Bob Dupont bob-dupont`; no message shown | PASS |
| 09 | Out of scope | "Nothing else a user of any application sees changes." | No baseline build was compared | none | UNVERIFIABLE |

`scripts/browser/broken-images.sh` exited 0 after screenshots 01, 02, 05 and 06.

## Notes

- 04: the spec does not say which message wins when the name gives a taken slug and the bib is taken too. The app shows the slug message. The admin who changes the name then reads the bib message on the next submit, as row 01 shows. Whether the bib message should come first is a product question, so this row is not a FAIL.
- 09: proving that nothing else visible changed needs a side-by-side comparison with `main` on every screen of every app. That is outside a single-feature browser walk, and the Runners screen itself showed no other change against the spec.
- The Runners screen offers no way to change the bib of an existing runner. So "gives a runner a bib" could be checked only on the create path.
- Data added to the local database: runner "Bob Dupont", bib 42, slug `bob-dupont`, in the current edition.

## Verdict: PASS_EXCEPT_UNVERIFIABLE
