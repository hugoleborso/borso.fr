# Visual validation — Friction inventory of PR #603, "What a member can check"

- Spec: [`../inventory.md`](../inventory.md)
- App: pragma, at http://localhost:5174/
- Run at: 2026-12-27T00:04:02Z
- Tooling: agent-browser 0.45.1, its pages driven and measured by a script over CDP
- Continues: [`visual-validation-2026-12-26-2347.md`](./visual-validation-2026-12-26-2347.md)

Only rows D1 and 20 of that report were checked, row 20 against the present wording of item 5. Items 1 to 4 and the invariants per screen were not run.

## Test data

The data is that of [`visual-validation-2026-12-26-2347.md`](./visual-validation-2026-12-26-2347.md) and of the report it links. No value is added. The songs were created again through *Add a song*: 256 letters W, 256 letters in words, and "Everything I Wanted to Say Before the Rain" (42 letters). "Slow Burn" is the seed's.

## Assertions

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| D1 | Seen | The undo offer leaves the setlist readable | Remove each of the four songs at 375 x 667 and on the six screens, with safe-area insets of 0, then of 50 and 34 px. Compare the box of the offer with those of the tabs and buttons | At most 78 px high (453 to 531 px at 375 x 667). It was 358 px. On upright phones and at 1280 x 720 it never meets the Songs, Lineup and My part tabs. The pictures looked at show the floating *Order* and *Add songs* clear of it. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-0000/undo-W-375x667.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-0000/undo-words-375x667.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-0000/undo-W-375x553-insets.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-0000/undo-W-667x375.png` | PASS |
| 20 | What a member can check | "In Pragma, the undo offer keeps to three lines, whatever the length of the title, and a title of 42 letters shows whole with its sentence at 375 px wide." | The same 56 removals, each undone. Count the lines, and compare the height of the text with its visible height | Both titles of 256 letters take 3 lines everywhere and end on an ellipsis. The title of 42 letters is whole with "removed from the setlist": 3 lines at 375 px (667 and 553 px high) and at 320 px, 2 lines on the wider screens. *Undo* is whole, nothing passes the right edge, and the song came back each time. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-0000/undo-title42-375x667.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-0000/undo-title42-375x553-insets.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-0000/undo-W-320x568.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-0000/undo-title42-320x568.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-0000/undo-title42-1280x720.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-0000/undo-short-375x667.png` | PASS |

## Notes

- **D1**: for its 6 seconds the offer covers part of the song rows behind it, and sometimes the *Add songs* line that ends the list. The floating *Add songs* button stays free.
- **20**: "a title of 42 letters" was read as the ordinary title of the test data. At 375 px it already fills the three lines. A title of 42 wide capitals was not tried, so this row does not prove the sentence shows whole for it.

## Verdict: PASS
