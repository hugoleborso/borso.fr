# Visual validation — An action made offline fails at once, and says so

- Spec: [`../spec/spec.md`](../spec/spec.md)
- App: last-loop-lepin, at http://localhost:5173/, `--built` at 004152480
- Run at: 2026-12-27T07:44:17Z
- Tooling: agent-browser 0.45.1
- Continues: `docs/features/meta/offline-writes-fail-at-once/validation/visual-validation-2026-12-27-1300.md`
- Rows checked: G19d and S20 of that report, against G19 of the spec as it reads now. The spec links no design.

## Test data

The data is in [the last report](visual-validation-2026-12-27-1300.md) and the ones it links. Lines added, because G19 now says which names are shown:

| Field, list or state | Bound, as the line of code that sets it, pasted with its `path:line` | Values |
|---|---|---|
| Several places both add | `export const MAXIMUM_STATION_NAME_LENGTH = 80;` at `apps/last-loop-lepin/domain/registration-limits.core.ts:18` | five places of 6 to 16 letters, 20 + 18 + 4 letters, 3 + 37 letters, 60 + 3 letters, « Col » + 35 W, three of 80 letters |

Both organisers added the places in the form, in two browsers. `psql` emptied the editions between two cases.

## Assertions

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| G19d | Spec | « One short sentence names the parts both changed that fit on one line at 375 px, then counts the others, as « +3 ». The first name is never cut, so the one of a place with 80 letters may take two lines. » | Both change the five parts of the edition, eight of the settings, then add the same places. Read the sentence at 375 × 553, where the line is 351 px wide, and measure it with one more name at the same letter size | The first name is never cut, and one place of 79 letters takes two lines, as allowed. But names that fit are counted instead of named. « Nom, Début, Fin, Boucle (min) +1 » hides « GPX (fichier .gpx) », and the whole list needs 290.5 px. « Dossards solo, Dossards relais +6 » hides « Coureurs par relais », which needs 315.1. « Col du Banchet, Croix du Pin +3 » hides « Lac Aiguebelette », which needs 295.5. « Col +1 » hides a place of 37 letters, which needs 268.6. The other way, « Col » and 35 W are both named and take two lines (406 px). `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/pensive-ptolemy-ardt4u/docs/features/meta/offline-writes-fail-at-once/validation/visual-validation-2026-12-27-1400/G19d-edition-five-375.png`, `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/pensive-ptolemy-ardt4u/docs/features/meta/offline-writes-fail-at-once/validation/visual-validation-2026-12-27-1400/G19d-settings-eight-375.png`, `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/pensive-ptolemy-ardt4u/docs/features/meta/offline-writes-fail-at-once/validation/visual-validation-2026-12-27-1400/G19d-five-short-375.png`, `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/pensive-ptolemy-ardt4u/docs/features/meta/offline-writes-fail-at-once/validation/visual-validation-2026-12-27-1400/G19d-short-then-37-375.png`, `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/pensive-ptolemy-ardt4u/docs/features/meta/offline-writes-fail-at-once/validation/visual-validation-2026-12-27-1400/G19d-short-then-35W-375.png`, `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/pensive-ptolemy-ardt4u/docs/features/meta/offline-writes-fail-at-once/validation/visual-validation-2026-12-27-1400/G19d-one-80-375.png` | FAIL |
| S20 | Seen | The message of a refusal is whole above the finish prompt | Density 3, prompt up. A save refused because both changed the price, in French and English, then « Enregistrer », « Verrouiller » and « Terminer la course » refused offline, at 375 × 553, 390 × 650, 320 × 568 and 667 × 375. Then the same shot with the prompt hidden | The tails of « g » and « p » and the feet of the brackets are drawn to their end. The box of the message ends 1 px above the border, at 156 for 157, and 204 for 205 at 320 px. With the prompt hidden, no pixel differs above the border. Under it, only the soft edge of the letters is covered, 14 pale pixels on one row of a third of a px. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-1400/S20-price-375x3.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-1400/S20-prompt-hidden-375x3.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-1400/S20-price-667x3.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-1400/S20-price-320x3.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-1400/S20-price-390x3.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-1400/S20-price-en-375x3.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-1400/S20-long-place-Shotgun-375x3.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-1400/S20-offline-save-375x3.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-1400/S20-lock-375x3.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-1400/S20-finish-375x3.png` | PASS |

## Notes

- **G19d** The list stops at 40 characters (`LONGEST_LIST_OF_CHANGED_NAMES` in `admin-errors.core.ts`), whatever the width of the letters. In ordinary words 60 characters fit on the line at 375 px, so the sentence counts names it has room for. In capital W, 40 characters do not fit, and a name after the first makes a second line. With ordinary words, no sentence with two names or more took a second line, at 375 px or at 320 px. If 40 characters is the rule wanted, the spec does not say it.
- With the message of two lines, every field of « Inscriptions » still ends above « Enregistrer » at 375 × 553, the lowest at 436.0 for a button at 437.0.

## Verdict: FAIL
