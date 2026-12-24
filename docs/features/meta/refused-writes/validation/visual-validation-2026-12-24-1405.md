# Visual validation — A refused write takes back only its own change

- Continues: [`visual-validation-2026-12-24-1325.md`](./visual-validation-2026-12-24-1325.md)
- Spec: [`../spec/spec.md`](../spec/spec.md)
- Dev URL: http://localhost:5174/ (Pragma)
- Run at: 2026-12-24T14:43:13Z
- Commit: e835b6d9b. The Pragma site sources and domain of the checkout the server reads were equal to it (`diff -rq`)
- Tooling: agent-browser 0.45.0. Playwright, attached to the agent-browser session, drove the drags and held or refused answers

Two rows fail, both on the timeline of a sketch. A dropped clip goes back to its old place for a frame, and can end out of sight (D24). A clip held near the right edge scrolls the ruler and the lanes away (D25). The undo (B15), the order of a setlist (D23, 18), the instruments (18b) and the closing of a vote (18c) are right.

## Test data

The data is that of [the last report](./visual-validation-2026-12-24-1325.md) and the ones it continues. Lines added:

| Field, list or state | Bound, and the file that holds it | Values |
|---|---|---|
| Several removals, each put back | None, `setlist-removal.hook.ts` | Three and four in a row, downwards and upwards, the same song twice, one earlier removal left out |
| Drops in the instruments | None, `InstrumentsList.tsx` | The six seeded instruments, up, down and between neighbours |
| Drops in the closing of a vote | 3 points a song, the vote API | Six songs with 3, 3, 2, 2, 1 and 1 points |
| Drops in a sketch | None, `SketchTimeline.tsx` | Two lanes, one 21 s clip at 0:06 and one at 0:12. Along the lane, to the other lane, both, and near the right edge |

## Assertions

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| B15 | Behaviour 15 | In a setlist of Pragma, `Undo` after a removal puts the song and every break back where they stood, on the screen at once and on the server, whichever other removal was refused meanwhile. Pressed before the removal is refused, it adds no second song. | `/setlists/:id` at 375 × 667. The gesture that failed, 28 times, requests delayed by 0, 150 or 300 ms. The 28 sequences of the last report. Five new chains, each with 0 and 300 ms and with short and long pauses. A reload after each | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1405/15-real-later-removed.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1405/15-real-later-after-undo.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1405/15-real-later-reloaded.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1405/15-real-atonce-removed.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1405/15-real-atonce-after-undo.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1405/15-real-atonce-reloaded.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1405/15-next-before-undo.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1405/15-next-after-undo.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1405/18-neighbours-after-undo.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1405/18-neighbours-reloaded.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1405/15-chain-threeInARow-reloaded.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1405/15-chain-backwards-reloaded.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1405/15-chain-sameAgain-reloaded.png`. Each run ends in the right order, on the screen and after the reload, with no second song | PASS |
| D23 | Seen | On the order of a setlist, a row just dropped jumps past its place, then slides back | `/setlists/:id/order` at 375 × 667 and 1280 × 720: a song down, a song up, two neighbours, a break. Position of each row read at each animation frame, painted frames kept by a screencast | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1405/D23-order-drop-frames.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1405/typed-order-375x667.png`. No row leaves its place after the release, in any drop. Not seen again | PASS |
| 18 | Behaviour 18 | A row dropped on the order of a setlist stays where it was dropped, with no jump | 33 drops: 20 answered at once, 4 held 700 ms, 4 refused after 700 ms. Then off centre, two drops in a row, by keyboard, by touch | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1405/D23-order-drop-frames.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1405/18-order-375x667-refused-2-after.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1405/18-order-touch-after.png`. Each row stands at its final place on the first frame read after the release, and stays there while the answer waits. A refusal brings the old order back with its message | PASS |
| 18b | Behaviour 18 | A row dropped in the list of instruments stays where it was dropped, with no jump | `/instruments`: the same 33 drops | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1405/18-instruments-drop-frames.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1405/18-instruments-375x667-refused-2-after.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1405/18-instruments-touch-after.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1405/typed-instruments-375x667.png`. As row 18. The refusal says « The change could not be saved. Try again. » | PASS |
| 18c | Brief | A song dropped in the closing of a setlist's vote stays where it was dropped | `/setlists/:id/vote`, « Close the vote »: 21 drops by mouse, 18 at 375 × 667 and 3 at 1280 × 720. This drop sends no request | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1405/18-vote-drop-frames.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1405/typed-vote-375x667.png`. No row leaves its place after the release | PASS |
| D24 | Seen | In the timeline of a sketch, a clip just dropped goes back to where it was taken, then comes to its new place. Dropped after the timeline scrolled under it, it ends out of sight | `/compos/:id/sketch`: 24 drops by mouse, 20 at 375 × 667 and 4 at 1280 × 720, along the lane, to the other lane, both | `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-574/docs/features/meta/refused-writes/validation/visual-validation-2026-12-24-1405/D24-sketch-lane-drop-frames.png`, `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-574/docs/features/meta/refused-writes/validation/visual-validation-2026-12-24-1405/D24-sketch-time-drop-frames-1280x720.png`, `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-574/docs/features/meta/refused-writes/validation/visual-validation-2026-12-24-1405/D24-sketch-edge-drop-frames.png`. The old place is painted for one frame in the drops drawn there, and read in 24 drops of 24. Near the right edge at 375 px, the clip is gone from the screen after the drop | FAIL |
| D25 | Seen | In the timeline of a sketch at 375 px, a clip held near the right edge scrolls the ruler and the lanes out of view | `/compos/:id/sketch` at 375 × 667: the clip at 0:06 dragged 80 px to the right and held about 600 ms | `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-574/docs/features/meta/refused-writes/validation/visual-validation-2026-12-24-1405/D24-sketch-edge-drop-frames.png`, first frame. No ruler, lane line or other clip is left beside the held clip, only empty background | FAIL |

## Notes

- D24, positions in pixels from the left or the top of the page.
  - To the other lane: the clip is at 237 when released, at 188, its old lane, on the next frame read, then at 236.
  - 80 px along the lane at 1280 × 720: it returns 80 px back for a frame, then comes to its place.
  - 80 px to the right at 375 px: the timeline scrolls while the clip is held. The clip is at 265 when released, then at -107, then at 685. The timeline ends at 359, so the clip is out of sight and the member has to scroll to find it. Seen in each of the drops made this way.
  - Holding the answer changes nothing.
  - Read in the code, not proven by a run: the move is written after an `await` in `writeSketch`, so the clip is drawn once from the old position. That `await` is already in ea4403cc2, where the branch starts, so the defect looks older than the branch.
- D25: the timeline ends at 1:00 and the scroll goes on past it for as long as the clip is held. Whether it is older than the branch was not checked in a build.
- 18 and 18b, a row released 14 px off its place goes to it in one step, with no slide.
- B15, a first browser session gave two runs where « Undo » was no longer offered 2.5 to 3.5 s after the removal. Screenshots of that session were hanging, one until its 30 s timeout. A recorder in the other session showed the offer staying 6 s, and the same gesture then passed 20 times of 20 with the delays. I read it as the harness, not proven.
- 18c and the sketch were dropped by mouse only. Touch in rows 18 and 18b is one drop each, with touch events sent over CDP.
- `[page-health]` printed nothing on the five screenshots typed by hand. `[screen-fits]` printed one line, on the sketch: « div "Timeline" scrolls sideways: 434 px in 207 px ». The spec leaves that sideways scroll out of scope, so it has no row.
- Not run: dark mode, reduced motion, French, the heights from 550 to 960 px, and a production build. The rows asked claim nothing on the first four.

## Verdict: FAIL
