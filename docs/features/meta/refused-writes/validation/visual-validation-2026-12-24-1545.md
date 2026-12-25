# Visual validation — A refused write takes back only its own change

- Continues: [`visual-validation-2026-12-24-1520.md`](./visual-validation-2026-12-24-1520.md)
- Spec: [`../spec/spec.md`](../spec/spec.md)
- Dev URL: http://localhost:5174/ (Pragma)
- Run at: 2026-12-24T16:03:20Z
- Commit: 9b75b3e4a. The Pragma site, domain and API sources of the checkout the server reads were equal to it (`diff -rq`)
- Tooling: agent-browser 0.45.0. Playwright, attached to the agent-browser session, drove the drags and held or refused answers

Row 19 fails. A clip held past the left or the right side of the timeline disappears, on a phone and on a computer (19). The end of the timeline (the failure of the last report), the page that scrolls to a lane off the screen, the ruler's last label (D26), the clip held above or below the lanes (D27) and the lanes' end (D28) are right.

## Test data

The data is that of [the last report](./visual-validation-2026-12-24-1520.md) and the ones it continues. Lines added:

| Field, list or state | Bound, and the file that holds it | Values |
|---|---|---|
| Clip held beside the timeline | None sideways, `sketch-timeline.core.ts` (`keepInTimelineHeight` bounds the height only) | At 375 px wide, pointer at 40, 140, 365 and 370 px. At 1280, at 40 and 1270 px. Clip taken 5, 20 or 100 px from its left side |
| Lane off the screen | None found, twelve lanes as before | First clip held 12 px above the bottom of the window, last lane's clip held 12 px below its top, 3 s |

## Assertions

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| 19 | Behaviour 19 | A clip dropped on the timeline of a sketch stays where it was dropped, and the clip stays in view while it is held. The timeline itself scrolls along the time only, and the page scrolls when a lane is off the screen. | `/compos/:id/sketch`: 21 scenarios at 375 × 667 and at 1280 × 720, by mouse, touch and keyboard, answers held, refused 500 and refused 409. Five with twelve lanes at each size. 24 drops at the end of four timelines at 375 × 667. Eight clips held beside the timeline. The stored place read back from the API | `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-574/docs/features/meta/refused-writes/validation/visual-validation-2026-12-24-1545/19-o12-side-left-touch-375x667-held.png`, `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-574/docs/features/meta/refused-writes/validation/visual-validation-2026-12-24-1545/19-o12-side-left-touch-375x667-after.png`, `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-574/docs/features/meta/refused-writes/validation/visual-validation-2026-12-24-1545/19-o12-side-right-365-touch-grab5-375x667-held.png`, `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-574/docs/features/meta/refused-writes/validation/visual-validation-2026-12-24-1545/19-o12-side-right-365-touch-grab5-375x667-after.png`, `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-574/docs/features/meta/refused-writes/validation/visual-validation-2026-12-24-1545/19-o12-side-left-1280x720-held.png`, `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-574/docs/features/meta/refused-writes/validation/visual-validation-2026-12-24-1545/19-o12-side-right-1270-1280x720-held.png`, `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-574/docs/features/meta/refused-writes/validation/visual-validation-2026-12-24-1545/19-o12-side-right-1270-1280x720-after.png`. Held at 40 px, over the lane names, nothing of the clip is drawn and no lane is lit. The same at 365 px on a phone and 1270 px on a computer. The other parts are right: `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-574/docs/features/meta/refused-writes/validation/visual-validation-2026-12-24-1545/19-o9-end-lane-375x667-held.png`, `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-574/docs/features/meta/refused-writes/validation/visual-validation-2026-12-24-1545/19-o9-end-lane-375x667-after.png`, `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-574/docs/features/meta/refused-writes/validation/visual-validation-2026-12-24-1545/19-o40-end-grab20-355-375x667-held.png`, `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-574/docs/features/meta/refused-writes/validation/visual-validation-2026-12-24-1545/19-o12-page-down-touch-375x667-l12-held.png`, `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-574/docs/features/meta/refused-writes/validation/visual-validation-2026-12-24-1545/19-o12-page-down-touch-375x667-l12-after.png`, `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-574/docs/features/meta/refused-writes/validation/visual-validation-2026-12-24-1545/19-o12-page-up-375x667-l12-held.png`, `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-574/docs/features/meta/refused-writes/validation/visual-validation-2026-12-24-1545/19-o12-page-down-1280x720-l12-held.png` | FAIL |
| D26 | Seen | At the end of a sketch's timeline, the last label of the ruler is cut | `/compos/:id/sketch`: scroll the timeline to its end, five timelines at 375 × 667 and at 1280 × 720. Text measured with a range | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1545/ruler-end-375x667-9.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1545/ruler-end-375x667-40.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1545/typed-sketch-1280x720.png`. « 1:00 » and « 1:30 » show whole. At 375 px the text ends 46 px before the edge. Not seen again | PASS |
| D27 | Seen | In the timeline of a sketch, a clip held above or below the lanes disappears | `/compos/:id/sketch`, two lanes: the clip of the second lane held 78 px lower, by touch and by mouse, the clip of the first lane held 98 px higher and 294 px lower. At 375 × 667 and 1280 × 720 | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1545/19-o12-out-below-touch-375x667-held.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1545/19-o12-out-above-375x667-held.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1545/19-o12-down-far-375x667-held.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1545/19-o12-out-below-1280x720-held.png`. The clip stops at the top or the bottom of the timeline, whole in height. The nearest lane is lit and takes the clip. Not seen again | PASS |
| D28 | Seen | At the end of a sketch's timeline on a phone, the lanes stop before the ruler does | `/compos/:id/sketch` at 375 × 667: scroll the timeline to its end, five timelines. Right side of the lanes against the right side of the timeline | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1545/typed-sketch-end-375x667.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1545/ruler-end-375x667-12.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1545/ruler-end-375x667-16.png`. Both end at 359 px on the five timelines, and the colour of a lit lane reaches the edge. Not seen again | PASS |

## Notes

- 19, what is seen of the held clip, 168 px wide. The timeline goes from 152 to 359 px on a phone, and its right side is at 1244 px on a computer.

  | Window | Pointer | Clip taken at | Clip's left side | Seen, held | Dropped at |
  |---|---|---|---|---|---|
  | 375, mouse and touch | 40 px | 100 px | -60 px | 0 | 0:00, in view |
  | 375, mouse | 140 px | 100 px | 40 px | 56 px | 0:00, in view |
  | 375, touch | 365 px | 5 px | 360 px | 0 | 1:10, out of view |
  | 375, mouse | 370 px | 5 px | 365 px | 0 | 1:11, out of view |
  | 375, mouse | 370 px | 20 px | 350 px | 9 px | 1:09, 8 px in view |
  | 1280, mouse | 40 px | 100 px | -60 px | 0 | 0:00, in view |
  | 1280, mouse | 1270 px | 20 px | 1250 px | 0 | 1:42, out of view |

  - The pointer stays inside the window in every one, so a finger can do the phone's.
  - Dropped past the right side, the clip is stored where the finger was, and nothing of it shows until the member scrolls the timeline.
  - Read in the code, not proven by a run: `keepInTimelineHeight` bounds the held clip in height and leaves it free sideways. Whether the clip already disappeared there before the branch was not checked in a build.
- 19, what the last report failed is fixed. At the end of the 60, 63, 67 and 91 s timelines, the finger at 330, 340, 350 and 355 px leaves 49, 39, 29 and 24 px of the clip in view. Held over « Basse », it is dropped on « Basse ».
- 19, twelve lanes: the page scrolled 330 px down on a phone and 211 px on a computer, by mouse and by touch, and the clip went to « Piste 11 ». It scrolled back up to « Voix » too. The timeline's own vertical scroll stayed at 0 in every scenario. After each release the clip is drawn in its final place at the next change read, at most 4 px along the time and 29 px in height from where it was held, which is the snap to the second and to the lane. A clip held left of 0:00 lands on 0:00.
- The case with the mouse 145 px past the right side of a 375 px window was driven again. A finger cannot leave the screen, so it does not count in row 19.
- `[page-health]` and `[screen-fits]` printed nothing on the two typed screenshots of the sketch.
- Touch is sent as touch events over CDP.
- Not run: dark mode, reduced motion, French, the heights from 550 to 960 px, and a production build. The rows asked claim nothing on them.

## Verdict: FAIL
