# Visual validation — A refused write takes back only its own change

- Continues: [`visual-validation-2026-12-24-1640.md`](./visual-validation-2026-12-24-1640.md)
- Spec: [`../spec/spec.md`](../spec/spec.md)
- Dev URL: http://localhost:5174/ (Pragma)
- Run at: 2026-12-24T17:42:00Z
- Commit: b04202cc0. The Pragma site and domain sources of the main checkout were equal to it (`diff -rq`)
- Tooling: agent-browser 0.45.0. Playwright, attached to the agent-browser session, drove the drags and held or refused answers

The page now jumps when a clip is dropped on a lane already in full view, up to 112 px measured (D29). It comes from the fix of the last failure. What the last report failed, the dropped clip hidden by the header or by `Add a lane`, is fixed (19). The closing of a vote (18c) is still right.

## Test data

The data is that of [the last report](./visual-validation-2026-12-24-1640.md) and the ones it continues. Lines added:

| Field, list or state | Bound, and the file that holds it | Values |
|---|---|---|
| Clip dropped on a lane in full view, twelve lanes, page at its end | `scroll-mt-(--page-header-height)` in `SketchTimeline.tsx`, `scroll-padding-top` in `tokens.css` | At 375 × 667 finger at y 215 px, at 1280 × 720 at y 205 px, from the last lane. Then a clip moved along the time only, in its own lane |

## Assertions

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| 19 | Behaviour 19 | A clip dropped on the timeline of a sketch goes to the lane that is lit, at the time where it was held, and is in view. It stays in view while it is held. The timeline itself scrolls along the time only, and the page scrolls when a lane is off the screen. | `/compos/:id/sketch`: the 101 drags of the last reports' scenarios at 375 × 667 and 1280 × 720. With twelve lanes, 26 drops near the header and `Add a lane`, then 63 at 375 px wide, from 550 to 950 px high in steps of 20. Lit lane, stored lane and time read back, share of the clip on top read with `elementFromPoint` at every frame, before and after the release | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1710/19-up-lane6-156-held-3s.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1710/19-up-lane6-156-after.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1710/19-up-1280-140-held-3s.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1710/19-up-1280-140-after.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1710/19-down-540-held-3s.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1710/19-down-540-after.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1710/19-o12-side-left-touch-375x667-held.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1710/19-o12-side-right-1270-1280x720-after.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1710/19-o12-page-down-touch-375x667-l12-after.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1710/19-o40-end-touch-375x667-after.png`. In the 89 drops with twelve lanes near the header or the bottom, 100 % of the clip's part inside the timeline is on top, held and dropped, and the lit lane is the stored one | PASS |
| 18c | Brief | A song dropped in the closing of a setlist's vote stays where it was dropped | `/setlists/:id/vote`, « Close the vote »: 24 drops by mouse, 12 at 375 × 667 and 12 at 1280 × 720, up and down. Position of each row read at each animation frame. This drop sends no request | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1710/18c-vote-drop-frames-375x667-0.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1710/18c-vote-drop-frames-375x667-2.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1710/18c-vote-drop-frames-1280x720-0.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1710/typed-vote-375x667.png`. The first change read after the release is the final order in every drop, and no row moves after it | PASS |
| D29 | Seen | In a long sketch, dropping a clip on a lane already in full view makes the page jump | `/compos/:id/sketch`, twelve lanes, page at its end: the last lane's clip dropped on a lane in full view, by touch and by mouse, then a clip moved along the time in its own lane. Page scroll and clip position read at every frame | `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-574/docs/features/meta/refused-writes/validation/visual-validation-2026-12-24-1710/D29-page-jumps-on-drop.gif`, `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-574/docs/features/meta/refused-writes/validation/visual-validation-2026-12-24-1710/19-vis-touch-1-lane-held-3s.png`, `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-574/docs/features/meta/refused-writes/validation/visual-validation-2026-12-24-1710/19-vis-touch-1-lane-after.png`, `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-574/docs/features/meta/refused-writes/validation/visual-validation-2026-12-24-1710/19-vis-same-lane-held-3s.png`, `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-574/docs/features/meta/refused-writes/validation/visual-validation-2026-12-24-1710/19-vis-same-lane-after.png`, `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-574/docs/features/meta/refused-writes/validation/visual-validation-2026-12-24-1710/19-vis-1280-1-lane-held-3s.png`, `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-574/docs/features/meta/refused-writes/validation/visual-validation-2026-12-24-1710/19-vis-1280-1-lane-after.png`. The page scrolls 112 px on a phone and 87 px on a computer, in one frame, and the clip leaves the place where it was released | FAIL |

## Notes

- D29, twelve lanes, page at its end.

  | Window | Gesture | Header ends at | Lane before the release | Page scroll | Clip's top, held then dropped |
  |---|---|---|---|---|---|
  | 375 × 667, touch and mouse | To « Piste 7 » | 151 px | 190 to 238 px, in full view | 329 to 217 px | 195 then 307 px |
  | 375 × 667, touch | Along the time, in « Piste 7 » | 151 px | 190 to 239 px, in full view | 329 to 217 px | 195 then 307 px |
  | 1280 × 720, touch | To « Piste 4 » | 133 px | 179 to 227 px, in full view | 210 to 123 px | 185 then 271 px |
  | 1280 × 720, mouse | Along the time, in « Piste 7 » | 133 px | 323 to 372 px | 210 px, no move | 328 then 328 px |

  - The header is counted twice. `getComputedStyle` gives `scroll-padding-top: 151px` on `html` and `scroll-margin-top: 151px` on the lane. The two add up, so any lane whose top is above 302 px is brought down to 302 px, as far as the page can scroll.
  - The same doubling places a lane the header hid 151 px lower than needed. In the case the last report failed, the page scrolls 208 px where 57 would do.
  - Commit edfc44d2a adds the scroll at the drop. The commit before it was not run.
  - Nothing of it shows when the page is at its top, nor in a sketch that fits the screen. The two-lane scenarios kept the page at 0.
- 19, what the last report failed is fixed. The clip released at y 156 or 138 px on a phone, and at 140 px on a computer, is whole under the header. Released at y 540 px, it is whole above `Add a lane`. The same holds in the 63 drops by height.
- 19, the lane under the header is lit while the header hides it, so the member may not see which lane is lit. The clip goes there, and the page shows it after the drop.
- 19, the time is the place held, snapped to the second: at most 4 px from it. A clip held left of 0:00 lands on 0:00. Past the left or right side, 44 px of the held clip stay in view, and at least 40 px after the drop. The timeline's own vertical scroll stayed at 0. A refused move goes back.
- 18c: the drops were made by mouse only.
- `[screen-fits]` printed « div "Timeline" scrolls sideways: 560 px in 207 px » on `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1710/typed-sketch-375x667.png`. It is the time axis, which the spec puts out of scope, so it has no row. `[page-health]` printed nothing on the typed screenshots.
- Touch is sent as touch events over CDP.
- Not run: dark mode, reduced motion, French, safe-area insets, and a production build. The rows asked claim nothing on them.

## Verdict: FAIL
