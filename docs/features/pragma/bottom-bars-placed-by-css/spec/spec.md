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

1. The tab bar stays at the bottom of the screen whatever `visualViewport` reports, such as a page slid with no keyboard, an area taller than the layout, a bounce past either edge, a negative height or a rotation. `visualViewport.height` never places it. A pinch zoom moves nothing.
2. The strip of page actions stays directly above the tab bar in the same states.
3. While a member types in a field on a phone, both bars are hidden. They come back at the same place once the field loses the focus. This is what CSS already does.
4. A sheet pads its content above the keyboard only while a field is typed in, by the height React Aria keeps on its overlay. A false figure with no field typed in leaves no blank at its foot, where the figures of `01d35a63` left 173 px (measured in Chromium).
5. The alarm reports a tab bar whose bottom is more than 2 px from the bottom of the layout viewport. It decides from the bar's rectangle and `innerHeight` alone, so a bounce or an impossible visible height neither starts nor hides a report. It judges no bar, misplaced or not, while `visualViewport.scale` is not 1, because a zoom shrinks `innerHeight` and not the layout viewport, so the two no longer compare. On a zoomed page of the [iPhone simulator](https://github.com/hugoleborso/borso.fr/actions/runs/52916681686) a bar at `bottom: 0` ended at 439 px for an `innerHeight` of 491.
6. The alarm reports a focused field the keyboard hides, and never one in sight, on a page iOS has slid as on one it has not. iOS counts the field's rectangle from the top of the visible screen ([iPhone simulator](https://github.com/hugoleborso/borso.fr/actions/runs/52917878422)), and Chromium from the top of the layout viewport. The alarm converts the rectangle to the layout viewport before it compares. With `offsetTop` at 212 and 404 px visible, a field at 30 to 74 is in sight and one at 442 to 486 is hidden. It judges no field while `visualViewport.scale` is not 1, for the reason of behaviour 5. With the figures of that zoomed page, a field at 230 to 274 px of 277.6 px visible was reported although it was in sight, and one false report hides the true ones. The cost is that a field really hidden while the page is zoomed is not reported.
7. In every site, an element held on the screen is `pinned` and takes the slide of the page back. A full-width bar at the bottom is hidden while a field is typed in, except the quick add bar of Talos, which holds the field, and its toasts, which tell the result of the gesture. A dialog follows the glass too, unless its field is typed in.
   - While a field is typed in on a phone, no `pinned` element takes the slide back, whatever edge holds it. iOS slides the page then to show the field, and a member who scrolls takes the header away as on any page.
   - `les-filles.html` keeps two `fixed` decorations, on a page with no text field.
8. `oxlint` refuses `fixed` and any layout read from `visualViewport` in a site. `fixed` in a class of an HTML page, and a `main.tsx` that never calls `followPageSlide`, are refused by `scripts/gates/stylesheet-contents.gate.ts`.

## The alarm, tried on the recorded events

The rule of behaviour 5, computed over the 18 tab-bar events:

| Events | What they are | Reported |
| --- | --- | --- |
| `01d35a63`, `f382d355`, `160e0e25`, `6f66e202`, `9eb533ed` | real losses | 5 of 5 |
| the 9 bounces | bar at the layout bottom | 0 of 9 |
| `a00ed6f7`, `dd4a0688`, `a6ec09b3` | undecidable, bar moved by exactly the page shift | the first two |
| `e95ccd2b` | real loss, layout height not recorded | cannot be computed |

The visible area is still recorded in the event, never used to decide. It lets a reader recognise the page shift.

What it cannot see: iOS moving a fixed bar on the glass while its rectangle still says the layout bottom. Only a person, or a picture from the simulator, shows that.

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
