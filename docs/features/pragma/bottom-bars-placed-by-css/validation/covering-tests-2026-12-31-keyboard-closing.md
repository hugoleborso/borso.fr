# The test of each behaviour the closing keyboard touches

It replaces the rows of `covering-tests-2026-12-31-member-moves.md` on the 1 s wait, which is gone. The other rows of that file still hold.

| Behaviour | Test file | Test title |
| --- | --- | --- |
| 1, 2. The bars stay in place when iOS puts the page back and still announces its slide | `apps/pragma/browser/bottom-bars.browser.test.ts` | stay in place when iOS puts the page back and still announces its slide |
| 1. A slide that is over is told from one that lasts, with the figures of iOS and of Chromium | `packages/shared/page-slide/page-slide.core.test.ts` | reads %s |
| 7. A `pinned` element stops taking the slide back in the frame where iOS ends it | `packages/shared/page-slide/page-slide.setup.test.ts` | stops in the frame where iOS puts the fixed elements back, with no event |
| 7. The page is read in each frame only while a slide is announced | `packages/shared/page-slide/page-slide.setup.test.ts` | looks once a frame while a slide is announced, and never otherwise |
| 5. The alarm judges what the frame draws | `apps/pragma/site/src/lib/screen-placement.adapter.test.ts` | judges the bar as the next frame draws it, once `pinned` has followed the page |
| 5. A bar in place while the keyboard closes is not reported, a lost one is, with no wait | `apps/pragma/site/src/lib/screen-placement.adapter.test.ts` | judges at once a bar %s, while an iPhone closes its keyboard |

## On the simulator

The changed code was injected in the Pragma preview of pull request 633, on `/recover`, with a bar in the classes of the tab bar. The figure is how far below its place the bar sat, in the frames after iOS put the `fixed` elements back. 120 alarms, 10 ms apart, judged each closing.

| State before the keyboard closes | 26.2 before | 26.2 after | 27.2 before | 27.2 after |
| --- | --- | --- | --- | --- |
| Field tapped | 62 px | 0 px | 59 px | 0 px |
| Page scrolled a little | 86 px | 0 px | 83 px | 0 px |
| App left, then returned to | 14 px | 0 px | not reproduced, no slide | 0 px, on a slide of 13 px |
| Page scrolled far | 337 px | 0 px | 330 px | 0 px |
| Runs | [first two](https://github.com/hugoleborso/borso.fr/actions/runs/53023090419), [last two](https://github.com/hugoleborso/borso.fr/actions/runs/53023090566) | [all four](https://github.com/hugoleborso/borso.fr/actions/runs/53026467719) | [first two](https://github.com/hugoleborso/borso.fr/actions/runs/53025181237), [last two](https://github.com/hugoleborso/borso.fr/actions/runs/53023090798) | [all four](https://github.com/hugoleborso/borso.fr/actions/runs/53026468092) |

- With the alarm in the frame, 0 of 960 checks reported the bar. With the same fix and the alarm in a timer, 10 of 720 did in the first three states, which is why it moved to the frame.
- In the state scrolled far, the 120 alarms started after the finger had moved the field away, so they had no sighting of it and 20 reported the field before it lost the focus. The alarm that watched from the start stayed silent on that gesture, on [26.2](https://github.com/hugoleborso/borso.fr/actions/runs/53026472327) and [27.2](https://github.com/hugoleborso/borso.fr/actions/runs/53026471984), and zoomed on [26.2](https://github.com/hugoleborso/borso.fr/actions/runs/53026476756) and [27.2](https://github.com/hugoleborso/borso.fr/actions/runs/53026477297).
- Not proven: what the glass shows between two frames, and any real iPhone. The figures come from `getBoundingClientRect`.
