# Pragma's bottom bars are placed by CSS

## Who it is for

A musician using Pragma on a phone, who changes page from the tab bar. They always find it at the bottom of the screen, after a bounce, a return from another app or a closed keyboard.

## Evidence

- The 21 `ScreenPlacementBreach` events of `BORSOFR-S` from 2026-11-30 to 12-26 hold 6 real losses of the tab bar (measured, each event read). In `01d35a63` the bar sat at 373 to 430 px of a 682 px layout. In `160e0e25` it was 191 px under the edge.
- The bars' `bottom` is `--visual-viewport-bottom-gap`, which `visual-viewport.adapter.ts` computes from `visualViewport`. Local Pragma fed the figures of `01d35a63` puts the bar at the same pixels (measured in Chromium).
- With `bottom: 0` instead, the same figures leave the bar at 625 to 682 of 682 px (measured in Chromium).
- The alarm judges the bar with the same `visualViewport` figures. 9 of the 21 events are a bar at the layout bottom that a bounce made it report.

## Behaviours

1. The tab bar stays at the bottom of the layout viewport whatever `visualViewport` reports, such as a short area left from a return to the app, an area taller than the layout, a bounce past either edge, a negative height, a pinch zoom or a rotation.
2. The strip of page actions stays directly above the tab bar in the same states.
3. While a member types in a field on a phone, both bars are hidden. They come back at the same place once the field loses the focus. This is what CSS already does.
4. A sheet pads its content above the keyboard only while a field is typed in. A false figure with no field typed in leaves no blank at its foot, where the figures of `01d35a63` left 173 px (measured in Chromium).
5. The alarm reports a tab bar whose bottom is more than 2 px from the bottom of the layout viewport. It decides from the bar's rectangle and `innerHeight` alone, so a bounce or an impossible visible height neither starts nor hides a report.
6. The alarm on a focused field that the keyboard hides is unchanged.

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
| Members who lose the tab bar | Sentry, message `ScreenPlacementBreach`, tag `screen.breach:tab-bar-off-layout-bottom`, by release. Add each lost bar the operator reports | 5 events of the old tag break the new rule, 2026-11-30 to 12-26 | 0, once events whose bar bottom equals the layout height minus the visible top are set aside | 26, the length of the baseline |

A zero proves that no bar left the layout bottom. It does not prove the absence of the iOS drift above, which only the simulator pictures and the operator's eye cover.

## Before the merge

Plain CSS is what drifted on 2026-11-14, on an iPhone whose version is unknown. The steps "type, close the keyboard, scroll" run on the preview with `scripts/iphone.sh`, on iOS 27.2 and 18. If the bar leaves the bottom there, this spec is refuted and nothing merges. On 2026-12-29 it held on [iOS 18.6](https://github.com/hugoleborso/borso.fr/actions/runs/52618955455), [26.2](https://github.com/hugoleborso/borso.fr/actions/runs/52619954168) and [27.2](https://github.com/hugoleborso/borso.fr/actions/runs/52621605692), in Safari and as an installed app: at the bottom in five positions, hidden while typing.

iOS 26.0 is a known risk. In September 2025, users of an [Apple forum thread](https://developer.apple.com/forums/thread/800125) wrote that after the keyboard "`bottom: 0` no longer works as expected". One saw it resolved in the 26.1 beta, another still had it on 26.0.1. A run on 26.0 says what a member on that version would see, if a simulator of it exists. Whether any member runs it is unknown.

## Out of scope

- Scrolling a focused field into view. `keyboard-reveal.adapter.ts` takes every `resize` for a keyboard, and its correction needs an iPhone keyboard to be tried.
- A sheet whose dialog gives the focus back to its field after the keyboard closes. It can still keep a blank under a false figure.
- The two field events nobody could decide, `74254bbb` and `68ca5384`.
