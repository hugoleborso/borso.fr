# Visual validation — A refused write takes back only its own change

- Continues: [`visual-validation-2026-12-24-1750.md`](./visual-validation-2026-12-24-1750.md)
- Spec: [`../spec/spec.md`](../spec/spec.md)
- Dev URL: http://localhost:5174/ (Pragma)
- Run at: 2026-12-24T19:00:06Z
- Commit: 797c599ee, whose last Pragma change is 2611bbdbe. The Pragma site and domain sources of the main checkout were equal to it before and after the run (`diff -rq`)
- Tooling: agent-browser 0.45.0. Playwright, attached to the agent-browser session, drove the drags and held or refused answers

Both rows pass. A clip dropped on a lane in full view no longer moves the page, low on the screen included (D29). A lane partly hidden is moved by exactly what was hidden. A dropped clip still lands on the lit lane at the time held (19).

## Test data

The data is that of [the last report](./visual-validation-2026-12-24-1750.md) and the ones it continues. Lines added:

| Field, list or state | Bound, and the file that holds it | Values |
|---|---|---|
| Lane at the edge of the visible area, twenty lanes, a fourth of them with a long name that wraps | Lane name 40, `apps/pragma/domain/input-limits.core.ts`. Margin `scroll-mb` in `SketchTimeline.tsx` | « Guitare électrique et chœurs du refrain ». Page set so that the lane's bottom is from 30 px above to 30 px under the top of `Add a lane`, and its top from 30 px under to 30 px above the header's bottom |
| Window | The `lg` breakpoint, where the bottom bar changes | 320 × 568, 375 × 667, 640 × 900, 768 × 1024, 1023 × 768, 1024 × 768, 1280 × 720, 1440 × 900, 667 × 375. 375 × 667 and 375 × 812 with insets of 50 and 34 px |

## Assertions

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| 19 | Behaviour 19 | A clip dropped on the timeline of a sketch goes to the lane that is lit, at the time where it was held, and is in view. It stays in view while it is held. The timeline itself scrolls along the time only, and the page scrolls when a lane is off the screen. | `/compos/:id/sketch`: the 101 drags of the last reports' scenarios at 375 × 667 and 1280 × 720. With twelve lanes, 31 drops, then 63 at 375 px wide, from 550 to 950 px high in steps of 20. Lit lane, stored lane and time read back, share of the clip on top read with `elementFromPoint` | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1830/19-up-lane6-156-held-3s.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1830/19-up-lane6-156-after.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1830/19-down-540-held-3s.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1830/19-down-540-after.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1830/19-o12-side-left-touch-375x667-held.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1830/19-o12-page-down-touch-375x667-l12-after.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1830/19-o40-end-touch-375x667-after.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1830/19-edge-375x812i-bot-hidden-by-12-after.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1830/19-land-covered-touch-after.png`. Every accepted drop is stored on the lit lane. In the 94 drops with twelve lanes, 100 % of the clip's part inside the timeline is on top after the drop | PASS |
| D29 | Seen | In a long sketch, dropping a clip on a lane already in full view makes the page jump | `/compos/:id/sketch`. The nine drops of the last report on lanes low on the screen, and its five with the page at its end. Then 560 drops at the edge of the visible area, by touch and by mouse, in ten windows, and four on a phone held sideways. Page scroll read at the release and after | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1830/D29-low-lane-drop-computer.gif`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1830/D29-low-lane-drop-phone.gif`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1830/19-low-1280-same-mouse-held-3s.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1830/19-low-1280-same-mouse-after.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1830/19-low-1280-lane-mouse-held-3s.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1830/19-low-1280-lane-mouse-after.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1830/19-low-same-touch-held-3s.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1830/19-low-same-touch-after.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1830/19-low-lane-touch-held-3s.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1830/19-low-lane-touch-after.png`. The page scrolls 0 px in the nine drops and in the five. No jump is left | PASS |

## Notes

- D29, the cases that failed in the last report.

  | Window | Gesture | Page scroll, last report | Page scroll, now |
  |---|---|---|---|
  | 1280 × 720, mouse and touch | Along the time, in « Piste 8 » | 0 to 54 px | 0 to 0 px |
  | 1280 × 720, mouse | To « Piste 8 », and along the time in it | 15 to 54 px | 15 to 15 px |
  | 375 × 667, touch and mouse | Along the time, in « Piste 7 », and to it | 20 to 45 px | 20 to 20 px |

- D29, the 560 drops at the edge. In 368 the lane was in full view at the release: the page moved 0 px in 354 and 1 px in 14. In 192 the lane was partly hidden, by up to 96 px: the page moved by exactly the hidden part. The clip was 100 % on top after all 560.
- D29, a phone held sideways, 667 × 375. Three drops on a lane in full view moved the page 0 px. One on a lane under `Add a lane` moved it 48 px, and the clip ended whole.
- 19, `up-12`, dragged fast to the very top of the phone, had 80 % of the clip on top for its worst frame while held, and 100 % once held still. The other 93 drops had 100 % at every frame while held.
- 19, on a phone the strip behind `Add a lane` fades the 20 px above the button. A lane brought just above the button has the lower edge of its clip in that fade. The clip is whole and its name is at full contrast, as for any content next to that strip: `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1830/19-edge-375x667-bot-hidden-by-12-after.png`. `elementFromPoint` does not see the fade, so this was judged on the image.
- 19, a drop on the last lane at the end of the page moves the page by 1 px, as in the last report.
- 19, a refused move goes back, so its clip ends off the lit lane, as asked by behaviour 8.
- `[page-health]` and `[screen-fits]` printed nothing on the typed screenshot, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1830/typed-sketch-375x667.png`.
- Touch is sent as touch events over CDP. The rows added to the local database were deleted.
- Not run: dark mode, reduced motion, French, and a production build. The rows asked claim nothing on them.

## Verdict: PASS
