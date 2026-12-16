# Visual validation — Replay a finished edition's race from Archives

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Dev URL: http://localhost:5173/ seeded with `race-finished` (edition `lepin-2026`, Alice finisher L5, Bob, Carla and Dan out)
- Run at: 2026-12-16T02:14Z, on 96f2b6d77defbf96a5ef405d8ead04a6584a4196
- Tooling: agent-browser 0.45.0, viewport 375 × 812 unless said

**Not independent.** The `visual-validator` agent could not be dispatched. The repository's `worktree-agent-starts-on-branch` PreToolUse hook rewrites the `Agent` call's input, and this cloud harness refuses a rewritten call. The implementing session walked the rows itself.

## Assertions

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| 01 | B1 | A finished edition's Archives card links to `/archives/<slug>` through "Replay the race" | open `/archives`, read the link | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-16-0214/01-archives-card.png`; link text "▶ Replay the race", href `/archives/lepin-2026` | PASS |
| 02 | B3, Happy 2 | Opens paused at the end; banner "Archive · <date>"; bar "End · HH:MM" with play | open `/archives/lepin-2026` | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-16-0214/02-opens-at-end.png`; banner "ARCHIVE · DECEMBER 15, 2026", bar "▶ / End · 14:55 / Alice, last one standing after 5 loops" | PASS |
| 03 | B3 | Standings at the end equal the server's final standings | Runners tab against `GET /api/standings/lepin-2026` | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-16-0214/03-runners-at-end.png`; screen 1 Alice finisher L5, 2 Bob, 3 Carla, 4 Dan; API ranks 1 to 4 in the same order and statuses | PASS |
| 04 | Happy 3, B9 | Play restarts from the start at x300; banner "Replay · <date>"; button becomes pause | tap play, wait 2 s | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-16-0214/05-playing-feed.png`; banner "REPLAY · DECEMBER 15, 2026", pause button present, bar "Loop 1 · 10:05" (start 09:55 plus 2 s × 300) | PASS |
| 05 | Happy 4 | Map markers move while it plays | seek to 30 min, list Leaflet markers | no runner marker, only "Start and finish", with 3 runners still running | FAIL |
| 06 | Happy 4 | The Feed tab lists only events up to the cursor | Feed tab at the end, then while playing | while playing only "Loop 1 start"; at the end "13:55 Bob drops out on loop 4" and "11:55 Carla drops out on loop 2" each listed twice | FAIL |
| 07 | Happy 4, B5 | Ticker and Runners tab show the state at the cursor | seek to 3 h after the start, Runners tab | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-16-0214/06-seek-runners.png`; "LOOP 4 · NEXT TOP IN 56:22 · STILL RUNNING 2", filters "All · 2 / Out · 2" | PASS |
| 08 | Happy 5 | Dragging the slider moves the cursor and recomputes | set the range input, fire `input` | bar label went from "Loop 1" to "Loop 4 · 12:59" | PASS |
| 09 | Happy 6, B8 | Reaching the end stops playback and the button returns to play | play, wait past the end | label "End · 14:55", play button back, `clearInterval` called once | PASS |
| 10 | B8 | Speeds x60, x300, x900 | tap each | `aria-pressed` follows the tap; ×900 then play moved 2 h 25 in 10 s | PASS |
| 11 | B7 | Time label and captions | read the bar at start, 30 min, 3 h, end | "Race start", "Dan did not start", "Carla out after loop 1", "Alice, last one standing after 5 loops" | PASS |
| 12 | B10 | No follow, alerts, self-punch, correction or CSV UI | query the page | 0 follow controls, 0 alert controls, 0 punch buttons, 0 CSV links; filters "All / Out" only | PASS |
| 13 | B10 | Picking a runner still focuses them | tap a map marker | blocked by row 05 | FAIL |
| 14 | B11 | The page never polls | count `/api/` requests over 15 s of play | 28 before, 28 after | PASS |
| 15 | B13 | Visible strings in French and English | switch the site to French | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-16-0214/11-french.png`; "REPLAY · 15 DÉCEMBRE 2026", "Boucle 1 · 10:25", "Dan n'a pas pris le départ" | PASS |
| 16 | B14 | Fits 375 px with the bar above the bottom navigation; bottom of the viewport from `md` | measure at 375 and 1024 | scrollWidth 375; bar bottom 744 = nav top 744; at 1024 bar bottom 768 = viewport | PASS |
| 17 | Edge | Unknown slug shows "not in the archives" with a link to Archives | open `/archives/nope-1999` | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-16-0214/08-unknown-slug.png`; "This edition is not in the archives." and an Archives link | PASS |
| 18 | Error | An endpoint fails, the unreachable card shows | abort `/api/standings/lepin-2026/events` | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-16-0214/09-endpoint-fails.png`; "The server is not answering right now." | PASS |

## Notes

- 05 and 13. The map hides runners of an edition whose status is `finished`, and the replay passed the finished edition through.
- 06. The feed deduces a late drop-out from the standings and also lists the server's record of it. The live page shares the code, so it shows the same duplicate.
- Happy 1 asks for the card "while the 2027 shotgun is open". The seed has no next edition. The card's button does not depend on the current edition (row 01).

## Verdict: FAIL
