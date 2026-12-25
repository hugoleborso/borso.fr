# Visual validation — A refused write takes back only its own change

- Continues: [`visual-validation-2026-12-24-1615.md`](./visual-validation-2026-12-24-1615.md)
- Spec: [`../spec/spec.md`](../spec/spec.md)
- Dev URL: http://localhost:5174/ (Pragma)
- Run at: 2026-12-24T17:02:00Z
- Commit: 97457959c. The Pragma site and domain sources of the checkout the server reads were equal to it (`diff -rq`)
- Tooling: agent-browser 0.45.0. Playwright, attached to the agent-browser session, drove the drags and held or refused answers

Row 19 fails on the drop. In a sketch of twelve lanes, a clip dropped at the edge of the page header lands in a lane the header hides, and leaves the screen. What the last report failed, the held clip covered by the header or by `Add a lane`, is fixed.

## Test data

The data is that of [the last report](./visual-validation-2026-12-24-1615.md) and the ones it continues. Lines added:

| Field, list or state | Bound, and the file that holds it | Values |
|---|---|---|
| Clip dropped near the header or `Add a lane`, twelve lanes | None found, `selectDroppedClip` takes the lane under the clip, hidden or not | The places of the last report, released, by touch and by mouse. Then a finger at y 156 and 540 px at 375 × 667, and at y 140, 150, 160 px at 1280 × 720 |
| Height of the window | 550 to 960 px, by the validator's procedure | 375 px wide, 550 to 950 px in steps of 20, the clip held 3 s at the header, then 115 px above the bottom, and released |

## Assertions

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| 19 | Behaviour 19 | A clip dropped on the timeline of a sketch stays where it was dropped, and the clip stays in view while it is held. The timeline itself scrolls along the time only, and the page scrolls when a lane is off the screen. | `/compos/:id/sketch`: every scenario of the last report at 375 × 667 and 1280 × 720, then twelve lanes with the clip held 3 s near the header and near `Add a lane`, and released. The share of the clip on top is read with `elementFromPoint`, at every frame of the hold and after the drop | `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-574/docs/features/meta/refused-writes/validation/visual-validation-2026-12-24-1640/19-drop-hidden-by-header.gif`, `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-574/docs/features/meta/refused-writes/validation/visual-validation-2026-12-24-1640/19-up-lane6-156-held-3s.png`, `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-574/docs/features/meta/refused-writes/validation/visual-validation-2026-12-24-1640/19-up-lane6-156-after.png`, `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-574/docs/features/meta/refused-writes/validation/visual-validation-2026-12-24-1640/19-up-1280-lane-140-held-3s.png`, `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-574/docs/features/meta/refused-writes/validation/visual-validation-2026-12-24-1640/19-up-1280-lane-140-after.png`, `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-574/docs/features/meta/refused-writes/validation/visual-validation-2026-12-24-1640/19-down-540-after.png`. The dropped clip is hidden. The other parts are right: `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-574/docs/features/meta/refused-writes/validation/visual-validation-2026-12-24-1640/19-up-110-held-3s.png`, `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-574/docs/features/meta/refused-writes/validation/visual-validation-2026-12-24-1640/19-down-552-held-3s.png`, `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-574/docs/features/meta/refused-writes/validation/visual-validation-2026-12-24-1640/19-down-655-after.png`, `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-574/docs/features/meta/refused-writes/validation/visual-validation-2026-12-24-1640/19-mouse-up-1280-held-3s.png`, `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-574/docs/features/meta/refused-writes/validation/visual-validation-2026-12-24-1640/19-o12-side-left-touch-375x667-held.png`, `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-574/docs/features/meta/refused-writes/validation/visual-validation-2026-12-24-1640/19-o12-side-right-1270-1280x720-held.png`, `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-574/docs/features/meta/refused-writes/validation/visual-validation-2026-12-24-1640/19-o40-end-touch-375x667-after.png` | FAIL |

## Notes

- 19, the clip dropped at the header, twelve lanes, page at its end. The clip of the last lane is moved up. While held, it is whole, drawn over the header. Once released, it goes behind the header.

  | Window | Finger at y | Header ends at | Clip held at | Clip after the drop | Seen after the drop |
  |---|---|---|---|---|---|
  | 375 × 667, touch and mouse | 156 px, on the visible lane « Piste 6 » | 151 px | 118 to 158 px | 99 to 139 px, lane « Piste 5 » | Nothing |
  | 375 × 667, touch and mouse | 138 px | 151 px | 118 to 158 px | 99 to 139 px | Nothing |
  | 1280 × 720, touch | 140 px | 133 px | 110 to 150 px | 88 to 128 px, lane « Piste 2 » | Nothing |
  | 1280 × 720, touch | 150 and 160 px | 133 px | 112 and 122 px | 136 to 176 px, lane « Piste 3 » | Whole |

  - The lane that takes the clip is lit while it is held, but the header hides that lane, so the member sees no lit lane. The API stores the hidden lane. The page does not scroll during the hold or after the drop. Scrolling up by hand should show the clip, which was not driven.
  - In the first case the finger is on a lane in view, and the clip still goes to the hidden one above.
  - By height, at 375 px wide with the finger at 138 px, part or all of the clip is hidden after the drop at every height from 550 to 710 px. Nothing is seen at 570, 630 and 670 px. From 730 px the page scrolls to its top and the clip is whole.
- 19, the same at the bottom, page at its top. With the finger 115 px above the bottom, `Add a lane` or its icon covers most of the dropped clip's sampled column at 550 px high, part of it at 570 px, and all of it at 590 px. At 375 × 667 with the finger at 540 px, 30 % of that column is covered.
- The share after a drop is read on one column of ten points, 10 px from the clip's left side. The share during the hold is read on 40 points.
- 19, what the last report failed is fixed. In all 71 holds near the header and `Add a lane`, including the 42 of the heights, 100 % of the clip's part inside the timeline was on top at every frame. The clip is drawn over the header, `Add a lane` and the tab bar.
- 19, the rest is right. Past the left or right side, 44 px of the held clip stay in view, and at least 40 px after the drop. At the end of the 60 s to 91 s timelines, 40 to 48 px stay in view. The timeline's own vertical scroll stayed at 0. With twelve lanes, the page scrolled 330 px on a phone and 211 px on a computer. The place read back from the API is the place drawn, and a refused move goes back.
- Whether the drop behind the header was already so before the branch was not checked in a build.
- `19-*-held-250ms` frames are not cited: a screenshot taken while the page scrolls draws the header and the tab bar out of place. Without a screenshot, 12 recorded drags of 12 show them still, so it is the tool, not the application.
- `[screen-fits]` printed « div "Timeline" scrolls sideways: 560 px in 207 px » on `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-574/docs/features/meta/refused-writes/validation/visual-validation-2026-12-24-1640/typed-sketch-375x667.png`. It is the time axis, which the spec puts out of scope, so it has no row. `[page-health]` printed nothing.
- Touch is sent as touch events over CDP.
- Not run: dark mode, reduced motion, French, safe-area insets, and a production build. The row asked claims nothing on them.

## Verdict: FAIL
