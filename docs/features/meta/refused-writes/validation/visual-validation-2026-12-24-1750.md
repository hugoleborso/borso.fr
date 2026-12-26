# Visual validation — A refused write takes back only its own change

- Continues: [`visual-validation-2026-12-24-1710.md`](./visual-validation-2026-12-24-1710.md)
- Spec: [`../spec/spec.md`](../spec/spec.md)
- Dev URL: http://localhost:5174/ (Pragma)
- Run at: 2026-12-24T18:12:07Z
- Commit: 7a9132af4, whose last Pragma change is 8f9474bf3. The Pragma site and domain sources of the main checkout were equal to it (`diff -rq`)
- Tooling: agent-browser 0.45.0. Playwright, attached to the agent-browser session, drove the drags and held or refused answers

The page still jumps when a clip is dropped on a lane already in full view, now only for a lane low on the screen (D29). The jump measured is 54 px on a computer and 25 px on a phone. The jump under the header, which the last report measured, is gone. The placement of a dropped clip is still right (19).

## Test data

The data is that of [the last report](./visual-validation-2026-12-24-1710.md) and the ones it continues. Lines added:

| Field, list or state | Bound, and the file that holds it | Values |
|---|---|---|
| Clip dropped on a lane in full view low on the screen, twelve lanes, page near its top | `scroll-mb-36` in `SketchTimeline.tsx` | At 1280 × 720, « Piste 8 » with the page at 0 and at 15 px. At 375 × 667, « Piste 7 » with the page at 20 px. Along the time in its own lane, and from another lane |

## Assertions

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| 19 | Behaviour 19 | A clip dropped on the timeline of a sketch goes to the lane that is lit, at the time where it was held, and is in view. It stays in view while it is held. The timeline itself scrolls along the time only, and the page scrolls when a lane is off the screen. | `/compos/:id/sketch`: the 101 drags of the last reports' scenarios at 375 × 667 and 1280 × 720. With twelve lanes, 31 drops, then 63 at 375 px wide, from 550 to 950 px high in steps of 20. Lit lane, stored lane and time read back, share of the clip on top read with `elementFromPoint` at every frame, before and after the release | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1750/19-up-lane6-156-held-3s.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1750/19-up-lane6-156-after.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1750/19-up-1280-140-held-3s.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1750/19-up-1280-140-after.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1750/19-down-540-held-3s.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1750/19-down-540-after.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1750/19-o12-side-left-touch-375x667-held.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1750/19-o12-side-right-1270-1280x720-after.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1750/19-o12-page-down-touch-375x667-l12-after.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1750/19-o40-end-touch-375x667-after.png`. In the 94 drops with twelve lanes, 100 % of the clip's part inside the timeline is on top, held and dropped, and the lit lane is the stored one | PASS |
| D29 | Seen | In a long sketch, dropping a clip on a lane already in full view makes the page jump | `/compos/:id/sketch`, twelve lanes. The five drops of the last report, page at its end, then nine drops with the page near its top, eight of them on a lane low on the screen, by touch and by mouse. Page scroll and clip position read at every frame | `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-574/docs/features/meta/refused-writes/validation/visual-validation-2026-12-24-1750/D29-page-jumps-on-drop-computer.gif`, `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-574/docs/features/meta/refused-writes/validation/visual-validation-2026-12-24-1750/D29-page-jumps-on-drop-phone.gif`, `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-574/docs/features/meta/refused-writes/validation/visual-validation-2026-12-24-1750/D29-computer-same-lane-held.png`, `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-574/docs/features/meta/refused-writes/validation/visual-validation-2026-12-24-1750/D29-computer-same-lane-after.png`, `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-574/docs/features/meta/refused-writes/validation/visual-validation-2026-12-24-1750/D29-computer-to-lane8-held.png`, `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-574/docs/features/meta/refused-writes/validation/visual-validation-2026-12-24-1750/D29-computer-to-lane8-after.png`, `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-574/docs/features/meta/refused-writes/validation/visual-validation-2026-12-24-1750/D29-phone-same-lane-held.png`, `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-574/docs/features/meta/refused-writes/validation/visual-validation-2026-12-24-1750/D29-phone-same-lane-after.png`, `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-574/docs/features/meta/refused-writes/validation/visual-validation-2026-12-24-1750/D29-phone-to-lane7-held.png`, `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-574/docs/features/meta/refused-writes/validation/visual-validation-2026-12-24-1750/D29-phone-to-lane7-after.png`. The page scrolls 54 px on a computer and 25 px on a phone, in one frame, though the lane and the clip were whole on the screen. The five drops of the last report no longer move the page: `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1750/19-vis-touch-1-lane-held-3s.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1750/19-vis-touch-1-lane-after.png` | FAIL |

## Notes

- D29, twelve lanes. The clip is 100 % on top before the release in each case.

  | Window | Gesture | `Add a lane` starts at | Lane before the release | Page scroll | Clip's top, held then dropped |
  |---|---|---|---|---|---|
  | 1280 × 720, mouse and touch | Along the time, in « Piste 8 » | 636 px | 581 to 630 px, in full view | 0 to 54 px | 586 then 532 px |
  | 1280 × 720, mouse | To « Piste 8 » | 636 px | 567 to 615 px, in full view | 15 to 54 px | 572 then 532 px |
  | 1280 × 720, mouse | Along the time, in « Piste 8 » | 636 px | 566 to 615 px, in full view | 15 to 54 px | 571 then 532 px |
  | 375 × 667, touch and mouse | Along the time, in « Piste 7 » | 551 px | 499 to 548 px, in full view | 20 to 45 px | 504 then 479 px |
  | 375 × 667, touch and mouse | To « Piste 7 » | 551 px | 500 to 548 px, in full view | 20 to 45 px | 504 then 479 px |
  | 1280 × 720, mouse | Along the time, in « Piste 5 » | 636 px | 437 to 486 px | 0 px, no move | 442 then 442 px |

  - The lane carries `scroll-mb-36`, 144 px. A lane whose bottom is below 576 px on a computer, or 523 px on a 667 px phone, is moved up to that line. `Add a lane` starts 60 px lower on the computer and 28 px lower on the phone.
  - On the computer `Add a lane` spans from x 1092 px. The clip ended at x 708 px, so the button was not above it at all.
  - The same margin moves a covered lane further than needed. Dropped at y 540 px on a phone, the lane ends 17 px under the top of `Add a lane`, and the page scrolls 45 px.
  - The last report did not try a lane low on the screen. 8f9474bf3 did not touch this margin.
- D29, what the last report measured is fixed. The page stays at 329 px on a phone and 210 px on a computer in its five drops. A lane the header hides is brought just under it, by 57 px on a phone where the last build scrolled 208 px.
- 19, a drop on the last lane at the end of the page moves the page by 1 px.
- 19, the time is the place held, snapped to the second: at most 4 px from it. A clip held left of 0:00 lands on 0:00. Past the left or right side, 44 px of the held clip stay in view, and at least 40 px after the drop. The timeline's own vertical scroll stayed at 0. A refused move goes back.
- `[page-health]` and `[screen-fits]` printed nothing on the typed screenshot, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1750/typed-sketch-375x667.png`. The last report quotes `[screen-fits]` on the time axis, which the spec puts out of scope.
- Touch is sent as touch events over CDP.
- Not run: dark mode, reduced motion, French, safe-area insets, and a production build. The rows asked claim nothing on them.

## Verdict: FAIL
