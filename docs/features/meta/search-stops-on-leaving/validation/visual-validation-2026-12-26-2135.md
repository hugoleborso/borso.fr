# Visual validation — A search stops when its form closes

- Spec: [`../spec/spec.md`](../spec/spec.md)
- App: pragma, at http://localhost:5174/
- Run at: 2026-12-26T21:52:23+00:00
- Tooling: agent-browser 0.45.1, driven by Playwright over its CDP address
- Continues: visual-validation-2026-12-26-2105.md
- Commit: `cbe40dd6c`, production build, except the follow-up sheet of D6 and the no-notice run of D7, both on the dev server
- Rows checked: B7, D5, D6, and behaviours 6 and 7

## Test data

The data is in [the report of 21:05](visual-validation-2026-12-26-2105.md). The searches reached the real Deezer service. The notice comes from `POST /api/songs` answered 422 in the browser. Two concert registrations were added to the local database for the follow-up sheet. Lines added, because behaviour 7 now describes the *Note* field:

| Field, list or state | Bound, and the file that holds it | Values |
|---|---|---|
| Note of an inspiration | 4096, `INSPIRATION_NOTE_MAX_LENGTH` | one letter, then two, three and four lines typed one after the other; eight short lines; 4096 W |

## Assertions

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| B6 | Behaviour 6 | "The sheet that asks for a song on the vote page shows its title once, and draws no empty list when nothing is found." | Open the sheet empty, search "Love", "zzqxjwv kkqz", one after the other, and 256 W, in French and English, on the six screens | the title is in the sheet's text once in every state; 25 rows for "Love"; no list element when nothing is found; `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2135/D6-vote-none-fr-375x553.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2135/D6-vote-none-en-375x553.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2135/B6-vote-hits-375x553.png` | PASS |
| B7 | Behaviour 7 | "The inspiration form scrolls nowhere but through its list of results, also with its own refusal shown, under one notice at 375 by 553 or none." | 22 states of the form, with no notice and with one refused song, in French and English, on the six screens; the refusals are title missing, link missing or not YouTube, end before start, passage too long | the repository's scroll scan finds nothing in 528 measures; at 375 x 553 under the notice, *Passage* refused has no scrolling box and the *Note* field ends 21 px above the button; `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2135/B7-notice-refused-fr-375x553.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2135/B7-notice-refused-en-375x553.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2135/B7-notice-results-refused-375x553.png` | PASS |
| B7b | Behaviour 7 | "The *Note* field starts on one line [...] and scrolls inside itself once the form is full." | Open *Passage* with an empty note, then fill 4096 letters | empty: 44 px high on every screen; 4096 letters: the field scrolls 1048 px in 122 px at 412 x 720 and the form does not scroll; `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2135/B7-note-full-412x720.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2135/B7-notice-refused-note3-375x553.png` | PASS |
| D5 | Seen | The *Passage* step scrolls once the form refuses the passage, with no banner | No notice, 390 x 650: a video, start 90, end 10, press *Ajouter*; then a passage too long | no scrolling box in either locale, and the *Note* field ends 25 px above the button; `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2135/D5-refused-fr-390x650.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2135/D5-refused-en-390x650.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2135/D5-too-long-390x650.png` | PASS |
| D6 | Seen | An empty box is drawn under "Rien trouvé sous ce nom." on the vote sheet | Search "zzqxjwv kkqz" on the vote sheet, and on the follow-up sheet with `IS_FOLLOW_UP_ASKED` turned to `true` in the module the browser receives | no `listbox` in either sheet, on the six screens, in both locales; `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2135/D6-vote-none-fr-375x553.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2135/D6-follow-up-none-375x553.png` | PASS |
| D7 | Behaviour 7 | "The *Note* field [...] grows with its text" | No notice, *Passage* with a video: click the empty *Note*, type one letter, then a second line | one letter makes the field jump from 44 to 66 px, the height it also has for two lines, so an empty line is drawn; `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/pragma-search-stops-on-leaving/docs/features/meta/search-stops-on-leaving/validation/visual-validation-2026-12-26-2135/D7-note-empty-390x650.png`, `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/pragma-search-stops-on-leaving/docs/features/meta/search-stops-on-leaving/validation/visual-validation-2026-12-26-2135/D7-note-one-letter-390x650.png` | FAIL |

## Notes

- D7: the field grows before its text needs it. With no notice, one letter takes it from 44 to 66 px at 375 x 553, 412 x 720, 1280 x 720 and 320 x 568, and to 60 px at 390 x 650, where the form is full. The second line then changes nothing. The sheet stands on the bottom of the screen, so on the phones the title, the tabs, the video and the two fields all move up 22 px at the first letter (16 px at 390 x 650), and 11 px at 1280 x 720. Clearing the text brings them back down. Under the notice at 375 x 553 the jump is from 44 to 56 px. It was not compared with `main`.
- B7: at 667 x 375 the form does scroll, for example 368 px in 127 px with a refusal (`https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2135/B7-refused-667x375.png`). The scan of the repository lets that screen scroll, and the fields below can be reached, so it is not counted as a failure. Two refused songs share one notice, and nine states measured under it fit too.
- D6: no member can open the follow-up sheet today, because `ConcertSignUpCard.tsx:41` sets `IS_FOLLOW_UP_ASKED` to `false`. No file was changed to open it.

## Verdict: FAIL
