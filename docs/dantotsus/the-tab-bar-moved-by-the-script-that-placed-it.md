---
date: 2026-12-29
introduced-at: conception
detected-at: production
severity: medium
related-pr: '#331'
fix-commits: [self]
eradication-kind: detection
eradication-paths: [apps/pragma/browser/bottom-bars.browser.test.ts, apps/pragma/site/src/components/organisms/BottomTabBar.tsx, apps/pragma/site/src/components/atoms/BottomActions.tsx, apps/pragma/site/src/components/molecules/sheet.variants.ts, apps/pragma/site/src/lib/screen-placement.core.ts]
time-to-detect: days
tags: [frontend, css, mobile, pragma]
zone: apps/pragma/site/src/lib/visual-viewport.adapter.ts
recurs: [the-keyboard-shrank-a-screen-css-could-not-see]
---

# Pragma: the tab bar is 252 px above the bottom of the screen instead of 0 px

## User impact

Musicians using Pragma on a phone lost the bar they change page with. The 21
`ScreenPlacementBreach` events of 2026-11-30 to 12-26 hold 6 real losses
(measured, each event read in Sentry). The others are 9 false alarms on a
bounce, 3 bars nobody could decide and 3 events about a field.

| Event | Seen | Expected |
| --- | --- | --- |
| `01d35a63`, a setlist, iPhone, installed app | The bar at 373 to 430 px of 682, in the middle of the screen | 625 to 682 px |
| `160e0e25`, home, iPhone | No bar, 191 px under the edge | The whole bar at the bottom |
| `9eb533ed`, a session, Chrome on Android | No bar, 57 px under the edge | The same |
| `6f66e202`, home, iPhone | 25 px of the bar's 57 | The same |
| `e95ccd2b`, home, iPhone | 12 px of the bar's 57 | The same |
| `f382d355`, a setlist, iPhone | No bar, above the top of the screen | The same |

The operator reported the mid-screen bar himself on 2026-12-01.

## Causal chain

- The tab bar was not at the bottom of the screen.
  - Its `bottom` was not 0. It was `--visual-viewport-bottom-gap`, which held
    252 px in `01d35a63` and -191 px in `160e0e25` (computed from the events).
    - A script wrote that variable from two figures of the browser. This is
      the line of defect, in `visual-viewport.adapter.ts`, together with the
      class that obeyed it:

      ```ts
      const bottomGap = visible === null ? 0 : host.innerHeight - visible.bottom;
      ```

      ```tsx
      className="lg:hidden fixed bottom-(--visual-viewport-bottom-gap) inset-x-0 …"
      ```

      - The figures matched no screen. They said 430 px visible of 682 with no
        field in use, a height of -136 px, and 837 px visible on a layout the
        bar was placed 191 px beyond.
        - The pull request that created the calculation removed its use on the
          same line. #331 replaced `bottom-0` by the variable and added
          `while-typing:hidden` (read in `161640e47`). The keyboard was the
          state it was built for, and there the bar is not shown. With no field
          typed in, every value other than 0 is wrong, unless iOS leaves a real
          shift after the keyboard closes.
        - Four pull requests repaired one state each and kept the calculation:
          #331 the keyboard, #333 the bounce, #451 the return to the app, #582
          the negative height.
          - The author of #331 had a screenshot and a Chromium with no
            keyboard, no bounce and no app switch.

**Trigger.** `apps/pragma/browser/bottom-bars.browser.test.ts` replays the
figures in seconds. With the old class, the figures of `01d35a63` put the bar
at 509 px once announced, and at 430 px before the last slide is announced, as
in the event.

## Root cause of occurrence

*Thought each new wrong position was a case the calculation had missed, actually
the calculation had no use left for the bar.* (Method)

#331 shipped two repairs together, the calculation and `while-typing:hidden`.
The second one hides the bar in the only state the first was made for, and
nothing could show which of the two worked. The entry of 15 November had named
the pattern, « Each fix then emulated the missing resize for one state », and
kept the emulation. #451 and #582 then repaired it twice more. It is one case of
[a defect judged finished when its case stops showing](./the-case-stopped-showing-and-its-cause-stayed.md).

The figures themselves are false after a bounce, a return to the app or a
resize. No screen shows -136 px. An
[Apple forum thread](https://developer.apple.com/forums/thread/800125)
says the same of iOS 26, after the keyboard closes:
"visualViewport.height consistently remains smaller than window.innerHeight".

A pinch zoom proves it with no made-up figure. In Chromium at 2x the script
writes a gap of 341 px, half the screen, with no keyboard (measured).

No tool in the author's reach showed those states. The iPhone simulator of
`scripts/iphone.sh` dates from 2026-12-25, after the four corrections.

## Detection failure causes

- **Unit tests:** they fed the figures the author imagined. One required the
  harmful value, a negative gap that "pulls the bars down".
- **Local validation:** Chromium here gives true figures at all times, so the
  calculation always answered 0.
- **Review:** each correction was read against the state it repaired, never
  against the need for a calculation.
- **Monitoring:** the alarm judged the bar with the figures that had placed
  it. It could not tell a lost bar from a false figure, so 9 bounces drowned
  the 6 losses.

## Options

| Option | Seen at | Result |
| --- | --- | --- |
| Leave it | ours | 8 of the 21 events still reported by the shipped check, and 3 replayed losses remain (measured) |
| Refuse a negative gap | ours | Clears the losses under the edge (computed). The bar stays 252 px up in `01d35a63` |
| `<main>` scrolls and the bar sits in the page flow | [refused earlier](./the-shell-that-scrolled-inside-a-window-that-still-could.md) | Not tried. It brings back the empty band of 410 points, and a lint rule refuses it |
| `bottom: 0`, hidden while typing | [Apple forum thread](https://developer.apple.com/forums/thread/800125) | The bar stays at 682 of 682 px in every state replayed below (measured in Chromium). The thread says iOS 26.0 itself breaks it after the keyboard, and one user saw that resolved in the 26.1 beta |

## Countermeasure

The two bars no longer read the variable. `while-typing:hidden`, already there,
covers the keyboard that #331 was written for. The unit test that required the
negative gap is deleted. The function is now `liftSheetsAboveKeyboard`, because
sheets are all it still serves, and a sheet reads the variable only while a
field is typed in.

Not proven yet on iOS, where plain CSS drifted on 2026-11-14 on a version nobody
recorded. The spec holds the merge until the simulator has played "type, close
the keyboard, scroll".

## Eradication

The faulty path is gone from both bars, and a sheet keeps it for the keyboard
alone. A browser test on the built site refuses its return before the merge.

**Reference:** the commit adding this file.

```diff
-      className="lg:hidden fixed bottom-(--visual-viewport-bottom-gap) inset-x-0 …"
+      className="lg:hidden fixed bottom-0 inset-x-0 …"
```

```diff
-    'pb-(--visual-viewport-bottom-gap) ' +
+    'while-typing:pb-(--visual-viewport-bottom-gap) ' +
```

```diff
-  return isRendered(bar) && Math.abs(bar.bottom - visible.bottom) > PINNED_EDGE_TOLERANCE_PX;
+  return isRendered(bar) && Math.abs(bar.bottom - layoutHeight) > PINNED_EDGE_TOLERANCE_PX;
```

The alarm stays, with another judge. It compares the bar's rectangle with
`innerHeight`, which places nothing. Over the recorded events it reports the 5
losses whose layout height is known and none of the 9 bounces (computed). It
also reports 2 of the 3 undecided bars.

The old class put back on the tab bar, then on the strip of actions, then on
the sheet:

```text
-   "tabBarBottom": 682,
+   "tabBarBottom": 509,
-   "actionsBottom": 626,
+   "actionsBottom": 453,
Expected: "0px"
Received: "173px"
```

`rg -l "visualViewport|visual-viewport" apps/*/site/src packages/shared` finds
Pragma alone.

| Way | Run | Result |
| --- | --- | --- |
| a short area left from a return to the app | `apps/pragma/browser/bottom-bars.browser.test.ts`, the tab bar of `01d35a63` | refused |
| a short area left from a return to the app | `apps/pragma/browser/bottom-bars.browser.test.ts`, the strip of page actions | refused |
| an area taller than the layout | `apps/pragma/browser/bottom-bars.browser.test.ts`, as `160e0e25` | refused |
| a negative height | `apps/pragma/browser/bottom-bars.browser.test.ts`, as `f382d355`. The script of today already wrote 0 for it, so only the calculation from before #582 showed it | refused |
| a pinch zoom to twice the size | `apps/pragma/browser/bottom-bars.browser.test.ts` | refused |
| follow a rotation before and after the visible area is announced | `apps/pragma/browser/bottom-bars.browser.test.ts` | refused |
| stay at the bottom after a return to the app that announces no true figure | `apps/pragma/browser/bottom-bars.browser.test.ts` | refused |
| are hidden while a field is typed in, then come back at the bottom | `apps/pragma/browser/bottom-bars.browser.test.ts` | refused |
| leave a sheet its whole height unless a field is typed in | `apps/pragma/browser/bottom-bars.browser.test.ts` | refused |
| reports nothing for a bar at the layout bottom | `apps/pragma/site/src/lib/screen-placement.adapter.test.ts`, on a bounce and on a height above `innerHeight` | refused |
| Blank at the foot of a sheet whose dialog gives the focus back to the field after the keyboard closes, 173 px under the figures of `01d35a63` | `apps/pragma/browser/bottom-bars.browser.test.ts`, with `field.blur()` in place of the focus on the close button | passes |
| A `resize` that is not the keyboard, with a field focused and scrolled away. The page goes from 272 to 169 px under the reader | `visualViewport.dispatchEvent(new Event('resize'))` on the song form, 320 x 240 | passes |
| iOS drawing the bar elsewhere after the keyboard, its rectangle unchanged | `apps/pragma/site/src/lib/screen-placement.core.test.ts`, whose judge reads the rectangle alone | passes |

The second way that passes reads no figure. `keyboard-reveal.adapter.ts` takes
every `resize` for a keyboard, which is another belief, and its correction needs
an iPhone keyboard to be tried.
