# Pragma's bottom bars are placed by CSS

## Who it is for

A musician using Pragma on a phone, who changes page from the tab bar. They always find it at the bottom of the screen, after a bounce, a return from another app or a closed keyboard.

## Evidence

- The 21 `ScreenPlacementBreach` events of `BORSOFR-S` from 2026-11-30 to 12-26 hold 6 real losses of the tab bar (measured, each event read). In `01d35a63` the bar sat at 373 to 430 px of a 682 px layout. In `160e0e25` it was 191 px under the edge.
- The bars' `bottom` is `--visual-viewport-bottom-gap`, which `visual-viewport.adapter.ts` computes from `visualViewport`. Local Pragma fed the figures of `01d35a63` puts the bar at the same pixels (measured in Chromium).
- iOS slides the page by `visualViewport.offsetTop` whenever it believes a keyboard is open, even one of another app, and a `fixed` element slides with it. `bottom: 0` alone leaves the bar at 603 of 682 px with the figures of `01d35a63` (measured in Chromium), and at 635 of 714 px after a scroll of 79 px ([iOS 27.2 simulator](https://github.com/hugoleborso/borso.fr/actions/runs/52779408301)).
- `bottom: 0` lowered by `offsetTop` ends at 714 of 714 px on the same simulator after 79 and 303 px of scroll, and at 682 of 682 px with the figures of `01d35a63`.
- The alarm judges the bar with the same `visualViewport` figures. 9 of the 21 events are a bar at the layout bottom that a bounce made it report.

## Behaviours

1. The tab bar stays at the bottom of the screen whatever `visualViewport` reports, such as a slide still announced once iOS has put the page back, a page slid with no keyboard, an area taller than the layout, a bounce past either edge, a negative height or a rotation. `visualViewport.height` never places it. A pinch zoom moves nothing.
2. The strip of page actions stays directly above the tab bar in the same states.
3. While a member types in a field on a phone, both bars are hidden. They come back at the same place once the field loses the focus. This is what CSS already does.
4. A sheet pads its content above the keyboard only while a field is typed in, by the height React Aria keeps on its overlay. A false figure with no field typed in leaves no blank at its foot, where the figures of `01d35a63` left 173 px (measured in Chromium).
5. The alarm reports a tab bar whose bottom is more than 2 px from the place CSS gives it, on a page at rest as on a zoomed one. That place is the bottom of the layout, where a `pinned` bar has given back the slide of the page. A bounce, a page pulled by a finger or an impossible visible height neither starts nor hides a report.
   - Zoomed, the 2 px are multiplied by the zoom, because iOS rounds the figures to a whole px of the zoomed page.
   - Each report carries the zoom.
   - The alarm judges in the frame that draws the bar, 400 ms after the last move, and reports a loss at once.
6. The alarm reports a focused field that shows less than 16 px of its height, under the keyboard or above the screen, and never one in sight. This holds on a page iOS has slid and on a zoomed one. It judges the height alone, so a zoomed field moved out by the left or the right is not reported.
   - It does not report a field the member moved himself. The field was in sight when his finger or his wheel started, and it kept its place in the page, or on the layout when it is fixed, within 2 px.
   - It still reports that field when the keyboard now covers the place where he saw it, when our layout or a script moves it, and at its next loss once it has been back in sight.
7. In every site, an element held on the screen is `pinned` and takes the slide of the page back. A full-width bar at the bottom is hidden while a field is typed in, except the quick add bar of Talos, which holds the field, and its toasts, which tell the result of the gesture. A dialog follows the glass too, unless its field is typed in.
   - While a field is typed in on a phone, no `pinned` element takes the slide back, whatever edge holds it. iOS slides the page then to show the field, and a member who scrolls takes the header away as on any page.
   - `les-filles.html` keeps two `fixed` decorations, on a page with no text field.
8. `oxlint` refuses `fixed` and any layout read from `visualViewport` in a site. `fixed` in a class of an HTML page, and a `main.tsx` that never calls `followPageSlide`, are refused by `scripts/gates/stylesheet-contents.gate.ts`.

## The alarm, tried on the recorded events

The bar compared with `innerHeight`, computed over the 18 tab-bar events. The events record no visible width, so no zoom is known:

| Events | What they are | Reported |
| --- | --- | --- |
| `01d35a63`, `f382d355`, `160e0e25`, `6f66e202`, `9eb533ed` | real losses | 5 of 5 |
| the 9 bounces | bar at the layout bottom | 0 of 9 |
| `a00ed6f7`, `dd4a0688`, `a6ec09b3` | undecidable, bar moved by exactly the page shift | the first two |
| `e95ccd2b` | real loss, layout height not recorded | cannot be computed |

A script held the bar of these events, and it took a bounce back. A `pinned` bar moves with the bounce, so the rule now adds `offsetTop` back past the edge of the page, as the last row of the next table asks. The five losses are reported by that rule too, and tests hold them.

What it cannot see: iOS moving a fixed bar on the glass while its rectangle still says the layout bottom. Only a person, or a picture from the simulator, shows that.

## What the alarm reads on an iPhone

Measured on `/recover` of the preview, with a bar added in the classes of the tab bar, the iPhone 17 simulator and its two-finger and one-finger gestures. iOS 27.2 where no version is named, and 26.2 gave the same figures within a few px. `innerHeight` is 714 and `clientHeight` 714 at rest.

| State | `innerHeight` | Visible width of 402 | `offsetTop` | Visible height | Bottom of the bar in place |
| --- | --- | --- | --- | --- | --- |
| Safari's own bars folded | 754 | 402 | 0 | 754 | 754 |
| Pinched | 408 | 230 | 105 | 408 | 609 |
| Pinched, then scrolled | 431 | 230 | 283 | 431 | 431 |
| Pinched a little | 603 | 321 | 37.9 | 603 | 676.1 |
| Barely pinched, iOS 26.2 | 710 | 400 | 1.3 | 710 | 712.7 |
| Pinched back out | 754 | 402 | 0 | 754 | 754 |
| Pulled below its top, iOS 26.2 | 637 | 402 | 0 | 714 | 714 |
| Pushed above its bottom, iOS 26.2 | 714 | 402 | 188 | 714 | 526 |

Runs [27.2 pinched](https://github.com/hugoleborso/borso.fr/actions/runs/52958684678), [27.2 with the keyboard](https://github.com/hugoleborso/borso.fr/actions/runs/52958691666), [26.2 pinched](https://github.com/hugoleborso/borso.fr/actions/runs/52958714101), [26.2 left and returned to](https://github.com/hugoleborso/borso.fr/actions/runs/52958736934), [26.2 bounced](https://github.com/hugoleborso/borso.fr/actions/runs/52962322875), [26.2 held smaller](https://github.com/hugoleborso/borso.fr/actions/runs/53016098737), [26.2 with its keyboard closing](https://github.com/hugoleborso/borso.fr/actions/runs/53003942745), a field scrolled away on [27.2](https://github.com/hugoleborso/borso.fr/actions/runs/52997722291) and [26.2](https://github.com/hugoleborso/borso.fr/actions/runs/53013209485).

- **One frame.** iOS counts a rectangle from the top of the visible screen, and Chromium from the top of the layout. The top of the document, `pageTop` and `offsetTop` give the difference. In every zoomed row, the bottom of the bar plus `offsetTop` is 714.
- **The height of the layout.** A zoom shrinks `innerHeight` and leaves `clientHeight`. The layout is the taller of the two, and never taller than the screen without its zoom. A page laid out taller than the screen would hide its bar, so the alarm reports it.
- **A page held smaller than the screen.** Two fingers can pinch the page below its normal width, and the visible width then passes 402, up to 461 on 26.2. On 27.2 it read `innerHeight` 1020 and `offsetTop` -55, and every `fixed` element ended at 965. The layout ends at the sum of the two. The alarm took 1020 and reported a bar in place.
- **A closing keyboard.** On 26.2 and 27.2, iOS puts every `fixed` element back 91 to 394 ms after the field loses the focus, and fires no event. For 421 to 499 ms more, `offsetTop`, `pageTop`, `height`, `scrollY` and the top of the document still give the open keyboard. Only the top of a `fixed` element tells the two apart, -62 then 0. The bar took back a slide that was gone, so it sat too low by the whole slide, 14 to 337 px. `followPageSlide` now reads a `fixed` marker in each frame while a slide is announced, and takes nothing back once the marker is back ([26.2 before](https://github.com/hugoleborso/borso.fr/actions/runs/53023090419), [27.2 before](https://github.com/hugoleborso/borso.fr/actions/runs/53025181237), [26.2 after](https://github.com/hugoleborso/borso.fr/actions/runs/53026467719), [27.2 after](https://github.com/hugoleborso/borso.fr/actions/runs/53026468092)).
- **A figure read between two frames.** A timer can still read the bar too low until the next frame, up to 22 ms in those runs. An alarm that judged there reported it, so the alarm judges in the frame.
- **A field the member scrolls away.** On 27.2 with the keyboard open, one drag took `pageTop` from 59 to 417 and the top of the field from 183 to -175. The field moved by exactly what the page moved, so its place in the page stayed at 242. A field moved by the layout changes that place.
- **The zoom.** It is `clientWidth` over the visible width. `visualViewport.scale` stays at an older value after the fingers are up. It read 1 on a page 400 px wide of 402, where the alarm of that day reported a bar in place, and 1.004 on a page pinched back to 402.

## Success

Production data records no bar position, so no database query can answer. The figure is read in Sentry.

| What people do | Query | Baseline (value, date) | Threshold | Checked how many days after production |
| --- | --- | --- | --- | --- |
| Members who lose the tab bar | Sentry, message `ScreenPlacementBreach`, tags `screen.breach:tab-bar-off-layout-bottom` and `screen.breach:tab-bar-off-visible-bottom`, production only. Add each lost bar the operator reports | 5 events of the old tag break the new rule, 2026-11-30 to 12-26 | 0, no event set aside | 14 |

A zero proves that no bar left the layout bottom. It does not prove the absence of the iOS drift above, which only the simulator pictures and the operator's eye cover.

## What iOS showed

On 2026-12-29 `bottom: 0` alone held at the top of the page on iOS 18.6, 26.2 and 27.2. On 2026-12-31 a page scrolled with its keyboard open refuted it on 27.2, and `offsetTop` was added to the position. The simulator scrolls by script, so a bar late behind a finger is not measured.

iOS 26.0 is a known risk. In September 2025, users of an [Apple forum thread](https://developer.apple.com/forums/thread/800125) wrote that after the keyboard "`bottom: 0` no longer works as expected". One saw it resolved in the 26.1 beta, another still had it on 26.0.1. A run on 26.0 says what a member on that version would see, if a simulator of it exists. Whether any member runs it is unknown.

## Out of scope

- Scrolling a focused field into view. `keyboard-reveal.adapter.ts` takes every `resize` for a keyboard, and its correction needs an iPhone keyboard to be tried.
- A sheet whose field keeps the focus while iOS announces a false height. It keeps a blank until the field loses the focus.
- The field event nobody could decide, `74254bbb`. `68ca5384` was a false report, which behaviour 6 ends: its field sat at 181 to 225 px of a visible screen 379 px high, so in sight.
