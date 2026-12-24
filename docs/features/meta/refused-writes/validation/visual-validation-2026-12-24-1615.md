# Visual validation — A refused write takes back only its own change

- Continues: [`visual-validation-2026-12-24-1545.md`](./visual-validation-2026-12-24-1545.md)
- Spec: [`../spec/spec.md`](../spec/spec.md)
- Dev URL: http://localhost:5174/ (Pragma)
- Run at: 2026-12-24T16:31:01Z
- Commit: 423c1064a. The Pragma site and domain sources of the checkout the server reads were equal to it (`diff -rq`)
- Tooling: agent-browser 0.45.0. Playwright, attached to the agent-browser session, drove the drags and held or refused answers

Row 19 fails on a new case. In a sketch of twelve lanes, a held clip goes behind the page header or behind `Add a lane`. What the last report failed, the clip held past the left or right side of the timeline, is fixed. D27 is still right.

## Test data

The data is that of [the last report](./visual-validation-2026-12-24-1545.md) and the ones it continues. Lines added:

| Field, list or state | Bound, and the file that holds it | Values |
|---|---|---|
| Clip held beside the timeline | 44 px kept in view, `sketch-timeline.core.ts` (`HELD_CLIP_SHOWN_PIXELS`) | The places of the last report, then the same with the timeline scrolled 60 px, with twelve lanes and the pointer in a bottom corner, with the answer held and refused |
| Clip held near the header or `Add a lane`, twelve lanes | None found, `keepOnTimeline` bounds the clip to the timeline only | By touch, 3 s. Last lane's clip, page at its end, finger at y 12, 110, 138 and 150 px. First lane's clip, page at its top, finger at y 552, 556, 575, 590 and 655 px |

## Assertions

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| 19 | Behaviour 19 | A clip dropped on the timeline of a sketch stays where it was dropped, and the clip stays in view while it is held. The timeline itself scrolls along the time only, and the page scrolls when a lane is off the screen. | `/compos/:id/sketch`: the 21 scenarios of the last report at 375 × 667 and at 1280 × 720, its 24 drops at the end of four timelines, clips held beside the timeline, twelve lanes. Then the share of the held clip that is on top, read at every frame with `elementFromPoint` | `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-574/docs/features/meta/refused-writes/validation/visual-validation-2026-12-24-1615/19-held-at-138-after-3s.png`, `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-574/docs/features/meta/refused-writes/validation/visual-validation-2026-12-24-1615/19-held-behind-header-110.png`, `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-574/docs/features/meta/refused-writes/validation/visual-validation-2026-12-24-1615/19-held-behind-add-a-lane.gif`, `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-574/docs/features/meta/refused-writes/validation/visual-validation-2026-12-24-1615/19-held-behind-add-a-lane.png`. The clip is behind the header or the button while it is held. The other parts are right: `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-574/docs/features/meta/refused-writes/validation/visual-validation-2026-12-24-1615/19-o12-side-left-touch-375x667-held.png`, `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-574/docs/features/meta/refused-writes/validation/visual-validation-2026-12-24-1615/19-o12-side-right-365-touch-grab5-375x667-held.png`, `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-574/docs/features/meta/refused-writes/validation/visual-validation-2026-12-24-1615/19-o12-side-right-365-touch-grab5-375x667-after.png`, `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-574/docs/features/meta/refused-writes/validation/visual-validation-2026-12-24-1615/19-o12-side-left-1280x720-held.png`, `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-574/docs/features/meta/refused-writes/validation/visual-validation-2026-12-24-1615/19-o12-side-right-1270-1280x720-held.png`, `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-574/docs/features/meta/refused-writes/validation/visual-validation-2026-12-24-1615/19-o12-side-right-1270-1280x720-after.png`, `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-574/docs/features/meta/refused-writes/validation/visual-validation-2026-12-24-1615/19-o12-page-down-touch-375x667-l12-after.png`, `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-574/docs/features/meta/refused-writes/validation/visual-validation-2026-12-24-1615/19-o40-end-touch-375x667-after.png` | FAIL |
| D27 | Seen | In the timeline of a sketch, a clip held above or below the lanes disappears | `/compos/:id/sketch`, two lanes: the clip of the second lane held 78 px lower, by touch and by mouse, the clip of the first lane held 98 px higher and 294 px lower, the clip of the second lane held above and left at once. At 375 × 667 and 1280 × 720 | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1615/19-o12-out-below-touch-375x667-held.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1615/19-o12-out-above-375x667-held.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1615/19-o12-down-far-375x667-held.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1615/19-o12-out-below-1280x720-held.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1615/19-o12-corner-top-left-375x667-held.png`. The clip stops at the top or the bottom of the timeline, 40 px high of 40. The nearest lane is lit and takes the clip. Not seen again | PASS |

## Notes

- 19, the held clip covered, twelve lanes, by touch. « On top » is the share of the clip's part inside the timeline that nothing covers.

  | Window | Moved | Finger at y | Least on top | How long |
  |---|---|---|---|---|
  | 375 × 667 | Up, page at its end | 138 px, clip taken in its middle | 20 % | The whole hold, 2.7 s. The page does not scroll |
  | 375 × 667 | Up, page at its end | 150 px, clip taken 5 px from its bottom | 20 % | The whole hold, 2.7 s. The page does not scroll |
  | 375 × 667 | Up, page at its end | 110 px | 0 % | 0.7 s with nothing seen, then the page reaches its top and the clip shows |
  | 375 × 667 | Up, page at its end | 12 px | 0 % | 0.25 s with nothing seen |
  | 1280 × 720 | Up, page at its end | 100 px | 0 % | 0.2 s with nothing seen |
  | 1280 × 720 | Up, page at its end | 146 px | 80 % | The whole hold |
  | 375 × 667 | Down, page at its top | 552 px, clip taken 3 px from its top | 3 % | 0.9 s under half |
  | 375 × 667 | Down, page at its top | 590 px | 0 % | 0.15 s with nothing seen |
  | 1280 × 720 | Down, page at its top | 638 px, at `Add a lane` | 23 % | 0.1 s under half |

  - The header covers the clip at the top, `Add a lane` at the bottom. A line of the clip is all that shows.
  - Once the page has scrolled to its end, the clip is whole again. The case that never ends is the finger just under the header, where the page does not scroll.
  - The last report measured the clip against the timeline and the window, not against what covers it. Whether it was already so before the branch was not checked in a build.
- 19, what the last report failed is fixed. Past the left or the right side, 44 px of the clip stay in view, at every frame of the holds measured, on a phone and on a computer, by touch and by mouse. The lane is lit. Dropped past the right side, 40 px of it stay in view, 4 px from where it was held. Dropped past the left side, it lands on 0:00, whole.
- 19, the rest: at the end of the 60, 63, 67 and 91 s timelines, 40 to 48 px of the clip are in view after the drop. The timeline's own vertical scroll stayed at 0 in every scenario. With twelve lanes, the page scrolled 330 px on a phone and 211 px on a computer, and the clip went to the last lane, in a corner too. The stored place read back from the API is the place drawn. A refused move goes back.
- `[screen-fits]` printed « div "Timeline" scrolls sideways: 560 px in 207 px » on `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1615/typed-sketch-375x667.png`. It is the time axis, which the spec puts out of scope, so it has no row. `[page-health]` printed nothing.
- Touch is sent as touch events over CDP.
- Not run: dark mode, reduced motion, French, the heights from 550 to 960 px, and a production build. The rows asked claim nothing on them.

## Verdict: FAIL
