# Visual validation — The tests answer faster, and check as much

- Continues: visual-validation-2026-12-23-1234.md
- Spec: [`../spec/spec.md`](../spec/spec.md)
- Dev URL: http://localhost:5174/
- Run at: 2026-12-23T14:04:41Z
- Tooling: agent-browser 0.45.1

Rows checked: D1 and 09 to 12 of the earlier report. D2 is new.

## Assertions

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| D1 | Seen | The title of the practised song is hidden under the pinned header (the defect of the earlier report, checked again) | Open `/sessions/<id>/practice` directly, by reload and through "Start the practice", press "Next song", then resize to 320, 700, 768, 1023, 1024 and 1280 px, and repeat with an 83-character title | The title is clear of the header each time. At 375 px the header covers 0 to 101 and `h1` "Midnight Drive" sits at 105 to 143. At 768 px it sits at 129, and at 1280 px at 157 under a header that ends at 121. "Lightning" also sits at 105. The long title wraps on 5 lines from 105. `--page-header-height` is `101px`, and no element passes the right edge. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-1354/D1-practice-375.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-1354/D1-practice-768.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-1354/D1-practice-1280.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-1354/D1-practice-next-song.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-1354/D1-practice-long-title.png` | PASS |
| 09 | Behaviour 4, pragma | the note of a practised song saves after a pause in the typing | Type in two bursts in the Note sheet of practice mode, and log each request | One PUT, sent 696 ms after the last key, with the whole text "Keep the bridge short". The sheet showed "Saving…" then "Saved". `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-1354/09-note-saved.png` | PASS |
| 10 | Behaviour 4, pragma | the last text typed is the one saved | Type, wait for the save to start, type more, then close the sheet before the save is answered. Read the server and reload | The text typed during the save is lost. "Slow intro" was sent, " then loud" was typed and visible, the sheet was closed, and no second PUT ever left. The server and the reloaded page hold only the first part. `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/pensive-gates-gch1fz/docs/features/meta/faster-core-tests/validation/visual-validation-2026-12-23-1354/10-note-lost.gif`, `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/pensive-gates-gch1fz/docs/features/meta/faster-core-tests/validation/visual-validation-2026-12-23-1354/10-note-typed.png`, `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/pensive-gates-gch1fz/docs/features/meta/faster-core-tests/validation/visual-validation-2026-12-23-1354/10-note-lost-after-reload.png` | FAIL |
| 11 | Behaviour 4, pragma | the lineup of a song lays itself out to the width it has | Open the setlist at 320 px and at 375 px, each on a fresh load | Afterglow, 7 instruments: at 320 px its column is 158 px and shows 5 plus "+2" (Guitare, Batterie). At 375 px it is 168 px and shows all 7. No slot passes its column. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-1354/11-lineup-320-fresh.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-1354/11-lineup-375-fresh.png` | PASS |
| 12 | Behaviour 4, pragma | and follows a change of width | Resize the setlist 320, 340, 360, 375, 700, 1280, 375, 320 px without a reload, then practice mode 320, 200, 180, 375 px | On the setlist, 5 plus "+2" at 320 px, 7 from 340 px up, and 5 plus "+2" again back at 320 px. In practice mode, 7 slots became 5 plus "+2" at 180 px and 7 again at 375 px. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-1354/12-lineup-320.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-1354/12-lineup-340.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-1354/12-lineup-375.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-1354/12-lineup-700.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-1354/12-lineup-1280.png` | PASS |
| D2 | Seen | The note typed in a song's sheet on the setlist page is lost the same way | Open Afterglow on `/setlists/<id>`, type "Slow intro", type " then loud" during the save, press Escape, then reload | One PUT with "Slow intro", none after. The server and the reloaded setlist show "Slow intro". Control on Lightning, closed 6 s later: "Slow intro then loud" is saved. `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/pensive-gates-gch1fz/docs/features/meta/faster-core-tests/validation/visual-validation-2026-12-23-1354/D2-setlist-sheet-typed.png`, `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/pensive-gates-gch1fz/docs/features/meta/faster-core-tests/validation/visual-validation-2026-12-23-1354/D2-setlist-after-reload.png` | FAIL |

## Notes

- **10, FAIL.** A member who keeps typing while the note is being saved, then closes the sheet, loses what was typed since the save started. Nothing on the screen says so. All runs are on "Midnight Drive".

  | Save answered in | Second text typed | Sheet closed | Stored |
  |---|---|---|---|
  | 800 ms (twice) | during the save | 100 ms after typing | first text only |
  | 300 ms | during the save | 50 ms after typing | first text only |
  | 2 s, real key presses and Escape (GIF) | during the save | at once | first text only |
  | 800 ms | during the save | 3 s after typing | both texts |
  | no added delay | after the save was answered | 50 ms after typing | both texts |

  The delays were added in the page, before the request left. The earlier report passed this row on two cases that still work: typing during a save with the sheet left open, and closing while no save is running. It did not combine them. Inferred from the code: closing asks for a new save, which waits for the running one, and `whenSaved` in `apps/pragma/site/src/lib/outbox-saving.setup.ts` never resolves once the sheet is gone. `git log -S` dates that never-resolving promise to `7352ed3a6`, "keep every change on the phone until the server has it".
- **D2, FAIL.** Same loss on the setlist page, with the save answered in 2 s. `SetlistEditor.tsx` also saves through `whenSaved`.
- Question: when a note that already has text is opened, the cursor sits before the first letter, so what is typed lands in front ("Slow intro" on "AAA BBB" gave "Slow introAAA BBB"). Should it open at the end of the text?
- Question: on the setlist, a song with 7 instruments leaves little room for the artist and the key. At 375 px "Afterglow" reads "Nova …" and its key G is cut. At 320 px, neither shows. Should the key stay visible before the last instruments?
- Question: with a very slow connection the sheet says "Saved" about 4 s after the save starts, before the server answered (seen once, 0.7 s before the answer). The page behind then says "2 changes waiting to be sent". Is "Saved" the right word for a change kept on the phone?

Rows added to the local pragma database: two practices dated today, a setlist "VV practice" of 3 songs, a setlist with a long name of 2 songs, and one song with an 83-character title. The notes of "VV practice" were rewritten by the runs. Of the screenshots, only the setlist and practice ones at 375 px and the long title were taken in a form the page-health hook reads, and it reported nothing.

## Verdict: FAIL
