# Visual validation — A refused write takes back only its own change

- Continues: [`visual-validation-2026-12-24-1455.md`](./visual-validation-2026-12-24-1455.md)
- Spec: [`../spec/spec.md`](../spec/spec.md)
- Dev URL: http://localhost:5174/ (Pragma)
- Run at: 2026-12-24T15:38:07Z
- Commit: 4c80bfb6a. The Pragma site, domain and API sources of the checkout the server reads were equal to it (`diff -rq`)
- Tooling: agent-browser 0.45.0. Playwright, attached to the agent-browser session, drove the drags and held or refused answers

Row 19 fails. On a phone, a clip held at the end of the timeline disappears when the timeline ends just after a ten-second mark, and one dropped there over another lane stays in its own (19). The lanes also stop short of the ruler there (D28). The cut label (D26), the clip held above or below the lanes (D27) and the closing of a vote (18c) are right.

## Test data

The data is that of [the last report](./visual-validation-2026-12-24-1455.md) and the ones it continues. Lines added:

| Field, list or state | Bound, and the file that holds it | Values |
|---|---|---|
| End of the ruler | Last clip end + 30 s, `domain/sketch.core.ts` | Last clip at 0:09 and 0:14 added, so timelines of 60 and 65 s beside those of 63, 67 and 91 s |
| Clip held at the end of the timeline | None, `SketchTimeline.tsx` | Taken 20 px from its left side, finger at 330, 340, 350 and 355 px of 375, held 3 s |

## Assertions

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| D26 | Seen | At the end of a sketch's timeline, the last label of the ruler is cut | `/compos/:id/sketch`: scroll the timeline to its end, five timelines at 375 × 667 and at 1280 × 720. Text measured with a range | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1520/ruler-end-375x667-12.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1520/ruler-end-375x667-40.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1520/ruler-end-375x667-9.png`. « 1:00 » and « 1:30 » show whole. The text passes the edge by 0.3 px at most. Not seen again | PASS |
| D27 | Seen | In the timeline of a sketch, a clip held above or below the lanes disappears | `/compos/:id/sketch`, two lanes: the clip of the second lane held 78 px lower, by touch and by mouse, the clip of the first lane held 98 px higher and 294 px lower. At 375 × 667 and 1280 × 720 | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1520/19-out-below-touch-375x667-held.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1520/19-out-below-touch-375x667-after.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1520/19-out-above-375x667-held.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1520/19-down-far-375x667-held.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1520/19-out-below-1280x720-held.png`. The clip stops at the top or the bottom of the timeline, whole in height. The nearest lane is lit and takes the clip. Not seen again | PASS |
| 19 | Behaviour 19 | A clip dropped on the timeline of a sketch stays where it was dropped, and the clip, the ruler and the lanes stay in view while it is held. | `/compos/:id/sketch`: 20 scenarios at 375 × 667 and at 1280 × 720, by mouse, touch and keyboard, answers held, refused 500 and refused 409. Three with twelve lanes at each size. Then a clip held 3 s at the end of four timelines at 375 × 667, 24 drops. The stored place read back from the API | `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-574/docs/features/meta/refused-writes/validation/visual-validation-2026-12-24-1520/19-o9-end-touch-375x667-held.png`, `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-574/docs/features/meta/refused-writes/validation/visual-validation-2026-12-24-1520/19-o9-end-touch-375x667-after.png`, `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-574/docs/features/meta/refused-writes/validation/visual-validation-2026-12-24-1520/19-o9-end-lane-375x667-held.png`, `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-574/docs/features/meta/refused-writes/validation/visual-validation-2026-12-24-1520/19-o9-end-lane-375x667-after.png`, `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-574/docs/features/meta/refused-writes/validation/visual-validation-2026-12-24-1520/19-o40-end-grab20-355-375x667-held.png`, `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-574/docs/features/meta/refused-writes/validation/visual-validation-2026-12-24-1520/19-o9-end-touch-340-375x667-held.png`. Last clip at 0:09, finger at 350 px: nothing of the held clip is drawn, and no lane is lit. Held over « Basse », it is dropped on « Voix ». The other scenarios are right | FAIL |
| 18c | Brief | A song dropped in the closing of a setlist's vote stays where it was dropped | `/setlists/:id/vote`, « Close the vote »: 28 drops by mouse, 16 at 375 × 667 and 12 at 1280 × 720, up and down. Position of each row read at each animation frame. This drop sends no request | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1520/18c-vote-drop-frames.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1520/18c-vote-drop-up-frames.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1520/18c-vote-drop-frames-1280x720.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-1520/typed-vote-375x667.png`. The first change read after the release is the final order, in every drop, and no row moves after it | PASS |
| D28 | Seen | At the end of a sketch's timeline on a phone, the lanes stop before the ruler does | `/compos/:id/sketch` at 375 × 667: scroll the timeline to its end. Right side of the lanes against the right side of the timeline | `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-574/docs/features/meta/refused-writes/validation/visual-validation-2026-12-24-1520/typed-sketch-end-375x667.png`, `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-574/docs/features/meta/refused-writes/validation/visual-validation-2026-12-24-1520/ruler-end-375x667-9.png`, `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-574/docs/features/meta/refused-writes/validation/visual-validation-2026-12-24-1520/ruler-end-375x667-40.png`, `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-574/docs/features/meta/refused-writes/validation/visual-validation-2026-12-24-1520/19-o9-end-touch-340-375x667-held.png`. The lane lines, and the colour of a lit lane, stop 34 px before the edge with a timeline of 60 s, 26 px at 91 s, 10 px at 63 s. Empty background is left under « 1:00 » | FAIL |

## Notes

- 19, what is seen of the held clip at 375 × 667, once the timeline has scrolled to its end. The timeline's right side is at 359 px.

  | Timeline | Lanes end at | Finger at 330 | 340 | 350 | 355 |
  |---|---|---|---|---|---|
  | 60 s | 325 px | 15 px | 5 px | 0 | 0 |
  | 91 s | 333 px | 23 px | 13 px | 3 px | 0 |
  | 63 s | 349 px | 39 px | 29 px | 19 px | 14 px |
  | 67 s | 359 px | 49 px | 39 px | 29 px | 24 px |

  - On the 60 s timeline, the clip held over « Basse » at 350 px was dropped at 1:01 on « Voix », on the screen and on the server. On the three others, the same gesture put it on « Basse ».
  - After the release the timeline grows, and the clip shows where the finger was.
  - At 1280 × 720 these timelines are narrower than the screen, so the case does not arise.
- 19 and D28 look like one cause, read in the code and not proven by a run. The ruler's last label now widens the scroll past the lanes, and each lane carries `overflow-x-clip`, which cuts the clip at the lane's end. Commit 40f0c90d0, the fix of D26, moved that class from the inner box to the lanes. The clip was not checked on the build before it.
- 18c: at 375 × 667 one more gesture, five times, took a row that stood under the bottom buttons. Nothing moved, and it is not counted. The same song was then dragged after a scroll. The drops were made by mouse only.
- `[screen-fits]` printed one line, on the sketch: « div "Timeline" scrolls sideways: 514 px in 207 px ». The spec leaves that sideways scroll out of scope, so it has no row. `[page-health]` printed nothing on the typed screenshots.
- Touch is sent as touch events over CDP.
- Not run: dark mode, reduced motion, French, the heights from 550 to 960 px, and a production build. The rows asked claim nothing on them.

## Verdict: FAIL
