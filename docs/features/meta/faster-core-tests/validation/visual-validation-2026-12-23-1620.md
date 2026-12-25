# Visual validation — The tests answer faster, and check as much

- Continues: visual-validation-2026-12-23-1354.md
- Spec: [`../spec/spec.md`](../spec/spec.md)
- Dev URL: http://localhost:5174/
- Run at: 2026-12-23T16:29:32Z
- Tooling: agent-browser 0.45.1

Rows checked: 10 and D2 of the earlier report, and no other. The pragma site and API sources behind the dev server were identical to `a869d9efe` (`diff -rq`).

## Assertions

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| 10 | Behaviour 4, pragma | the last text typed is the one saved | In the Note sheet of practice mode, with each save held 2 s, type "Slow intro" with real keys, type " then loud" while it says "Saving…", press Escape before the save is answered. Read the server and reload | Two PUTs left. "Slow intro" went first, then "Slow intro then loud", sent 19 ms after the first was answered and with the sheet already closed. The server and the reloaded page both hold "Slow intro then loud". Eight other timings, in the notes, also kept the last text. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-1620/10-note-kept.gif`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-1620/10-note-typed.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-1620/10-note-kept-after-reload.png` | PASS |
| D2 | Seen | The note typed in a song's sheet on the setlist page is lost the same way (the defect of the earlier report, checked again) | Open Afterglow on `/setlists/<id>`, with each save held 2 s, type "Slow intro" with real keys, type " then loud" during the save, press Escape, then reload | The text is no longer lost. Two PUTs left, the second with "Slow intro then loud", 11 ms after the first was answered and with the sheet closed. The server and the reloaded setlist show "Slow intro then loud". Three other timings, in the notes, also kept the last text. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-1620/D2-setlist-sheet-typed.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-1620/D2-setlist-after-reload.png` | PASS |

## Notes

- Timings run besides the real-key ones. Each types a first text, waits for its save to start (or to be answered, where the table says so), types a second text, then closes the sheet with its Close button. Text was inserted by script here. "Held before" delays the request before it leaves, "held after" delays the answer once the server has given it.

  | Screen | Save held | Sheet closed | Then | Stored |
  |---|---|---|---|---|
  | Practice | 800 ms before | 100 ms after typing | stay | both texts |
  | Practice | 300 ms before | 50 ms after typing | stay | both texts |
  | Practice | 800 ms after | 100 ms after typing | stay | both texts |
  | Practice | 800 ms before | 3 s after typing | stay | both texts |
  | Practice | not held, second text typed after the answer | 50 ms after typing | stay | both texts |
  | Practice | 6 s before | 60 ms after typing | stay | both texts |
  | Practice | 1.5 s before | 60 ms after typing | "Next song" | both texts, on the first song |
  | Practice | 1.5 s before | 60 ms after typing | "Home" | both texts |
  | Setlist | 300 ms before | 50 ms after typing | stay | both texts |
  | Setlist | 800 ms after | 100 ms after typing | stay | both texts |
  | Setlist | 800 ms before | 4 s after typing | stay | both texts |

- Three practice runs (800 ms after, 800 ms before with a 3 s close, and the save not held) started from a note the page still showed from the run before, so the two texts were added after it.
- Not tried: a save the server refuses, a lost connection, and a page reloaded while the first save is still running.
- The page-health hook read one typed screenshot of each of the two screens and reported nothing. `agent-browser errors` was empty.
- No row was added to the database. The notes of the local "VV practice" setlist were cleared and rewritten by the runs.

## Verdict: PASS
