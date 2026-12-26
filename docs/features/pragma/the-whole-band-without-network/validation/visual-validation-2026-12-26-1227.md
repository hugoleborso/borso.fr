# Visual validation — The whole band is on the phone, with or without network

- Continues: [`visual-validation-2026-12-26-1159.md`](visual-validation-2026-12-26-1159.md)
- Spec: [`../spec/spec.md`](../spec/spec.md)
- App: pragma at commit 0ceefe816, at http://localhost:5174, production build. The exports were driven through a local proxy that refuses requests
- Run at: 2026-12-26T12:36:49Z
- Tooling: agent-browser 0.45.1, and Playwright 1.66.1 for the scripted exports

## Test data

The data is that of [`visual-validation-2026-12-26-1159.md`](visual-validation-2026-12-26-1159.md), limited to the renames before an export and the ticked task. The database was seeded again, and the fake Spotify account of the local server was set to `connected`. These lines are added.

| Field, list or state | Bound, and the file that holds it | Values |
|---|---|---|
| Export behind a refused rename | none | the first export, which creates the playlist, and a setlist whose name is empty (set with `psql`) |
| Second rename while the export waits | none | also one that is accepted |

## Assertions

Only the two rows asked for are checked again.

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| 14e | Use cases | "The playlist takes the name the setlist has then, so a refused rename never reaches it." | Exported behind a rename, renamed again while the export waited, and refused that second rename with 400, 500 and 400. Also one rename refused with 400 on the first export, one refused with 500 eight times, one refused on an unnamed setlist, and a second rename accepted | The fake Spotify and the database hold the same name each time. "N1b" refused, both hold "N1a". "N2b" answered 500, both hold "N2a". "N3b" refused, both hold "N3a". "F400" refused, both hold "Set principal". "S500" set aside after 124 s, both hold "A2". "A2" accepted, both hold "A2". With an empty name, the playlist is "Untitled setlist", as on the page. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-1227/14-export-second-refused-N1.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-1227/14-export-second-refused-N2.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-1227/14-export-second-refused-N3.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-1227/14-export-second-accepted.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-1227/14-create-after-400.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-1227/14-export-after-500.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-1227/14-export-untitled.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-1227/14-export-normal.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-1227/14-setlist-typed.png` | PASS |
| D3 | Seen | A tab of the bottom bar opens at the first touch, on `/tasks` after a task is ticked | Ticked a task, then touched "Setlists" with `scripts/phone.sh touch` 0.3, 2 and 6 s later, and "Songs" 1 s later, at 375 x 812, online. The same without a tick. Read the bar every 50 ms during a touch of 400 ms | The first touch opens the tab, five times of five. During the 400 ms touch the box keeps the focus, the bar stays displayed (`flex`) in 8 readings of 8, `html` has no `data-press-while-typing`, and the tab opens. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-1227/D3-tasks-ticked.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-1227/D3-setlists-opened.png` | PASS |

## Notes

No row failed. How it was run:

- In 14e, presses were browser clicks, not real touches. Spotify is the fake one, so no real playlist was written.
- D3 was driven with real touches in Chromium. Safari on an iPhone was not checked.
- The bar hiding while a text field is typed in was not checked again.

## Verdict: PASS
