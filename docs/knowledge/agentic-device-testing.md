---
summary: 'A 375 px Chromium resize is not a phone test; a real tap here is `scripts/phone.sh touch <selector>`, and Safari on an iPhone simulator is `scripts/iphone.sh`, which runs on a GitHub macOS machine.'
triggers:
  paths:
    - 'apps/*/site/index.html'
    - 'apps/*/site/src/lib/*viewport*'
    - 'apps/*/site/src/lib/*keyboard*'
    - 'apps/*/site/src/components/molecules/Sheet.tsx'
    - 'apps/*/site/src/components/organisms/Galaxy.tsx'
  commands:
    - 'scripts/phone\.sh'
    - 'scripts/iphone\.sh'
    - '\bset viewport 3[0-9][0-9]\b'
    - '\b(adb|xcrun simctl)\b'
---

# Testing on a phone from an agent session

[`/visual-validation`](../../.claude/skills/visual-validation/SKILL.md)
drives `agent-browser`, a desktop Chromium. Use it for the layout at 375 px, and
use `scripts/phone.sh touch` when the question is about touch, because a
viewport resize is not a device.

## The difference between a viewport and a device

Resizing a desktop Chromium window to 375 pixels tests the layout at 375
pixels. It does not test the device, and four things stay wrong.

The pointer stays fine rather than coarse unless you emulate it explicitly, so a
hover-only affordance still appears to work. See
[`agent-browser-coarse-pointer-emulation.md`](./agent-browser-coarse-pointer-emulation.md).

The software keyboard never appears, so a form that the keyboard would cover
looks fine.

Safari on iOS and Chrome on Android differ from desktop Chromium on scroll
chaining, on `100vh` against the dynamic toolbar, and on touch event ordering.

They also differ on **layout**, which this list did not say until a dialog
reached a phone as a bare title bar. WebKit follows the flexbox specification
where Blink is lenient, so markup that is wrong on paper can draw correctly in
every check that runs here and collapse to zero height on the device — with no
gesture involved, and nothing for a touch pass to find. See
[`../dantotsus/a-dialog-that-only-collapsed-on-a-phone.md`](../dantotsus/a-dialog-that-only-collapsed-on-a-phone.md).

Real device pixel ratios change how a hairline border and a small font actually
render.

So a 375 pixel Chromium pass is a cheap first filter, and a simulator, an
emulator or a real phone is the real check.

## What does not work in the Claude Code web sandbox

The sandbox this repository's agent sessions run in is Linux x86_64 with no
`/dev/kvm`, no Android SDK platform tools, and no macOS. So Chromium is the only
browser that runs in it. An iPhone runs elsewhere, as the next section says.

Last verified: 2026-08-15 — `uname -sm` answered `Linux x86_64`, `ls /dev/kvm`
found nothing, and neither `adb` nor `emulator` is on `PATH`.

Checking for the constraint before starting:

```bash
uname -sm                      # expect Darwin for iOS work
ls /dev/kvm                    # expect the device to exist for Android emulators
command -v adb emulator        # expect both on PATH for Android
```

When any of the three is missing, say so and return a partial verdict. Do not
resize a desktop Chromium window and report it as a phone result, because the
four differences above are exactly what the phone pass exists to catch.

The operator never tests a preview. A pull request names what only a device
can confirm as a gap under *Validation*, and a check the app runs on itself,
such as `ScreenPlacementBreach`, reports it from real phones once live. CI
keeps the Chromium viewport pass.

## Safari on an iPhone simulator

`scripts/iphone.sh <steps file> <output folder>` plays a list of steps in Safari
on an iPhone simulator and brings the pictures back. Its header lists the steps.
It runs on a GitHub macOS machine, for free on a public repository
([ADR-2026-12-25T1820](../adr/2026-12-25T1820-iphone-simulator-on-github-macos-machines.md)).

It opens public URLs only, so check a preview. The log and the pictures are
public, so use a preview's seeded accounts and never a real one.

A preview is not dated. For an app whose screen depends on the date, call its
`/api/__test/clock` route from an `eval` step.

A run took from 8 to 15 minutes on 2026-12-25, once a Mac was free. GitHub gives
up when no Mac comes free in 15 minutes, which happened to two runs that evening,
and the script then says to run it again. So play the steps in Chromium first,
and put every screen of one check in one file.

Sign in with a `fetch` in an `eval` step. The form brings the Save Password
prompt of iOS, which hides the page until `press Not Now`.

`eval` returns a value and does not wait for a promise. Store the answer on
`window`, add a `pause`, and read it with a second `eval`.

## A change to the visible screen on iOS

By default the keyboard shrinks only the visual viewport. `position: fixed`,
`%` and `dvh` measure the layout viewport, which keeps its full height, so a
bar or a field lands under the keyboard or slides off the visible screen.
Every app page now declares `interactive-widget=resizes-content`, and
`scripts/gates/viewport-follows-keyboard.gate.ts` refuses a page without it. See
[`../dantotsus/the-keyboard-shrank-a-screen-css-could-not-see.md`](../dantotsus/the-keyboard-shrank-a-screen-css-could-not-see.md).

Scrolling moves the screen too. Safari's toolbar collapses and expands while
the page scrolls, and `dvh` follows it, so an element in the page's flow sized
on `dvh` grows and shrinks under the thumb. Headless Chromium has no such
toolbar, and `100svh` equals `100dvh` there (812 px at 375 × 812, measured on
PR #458), so no pass here can show it. Use `svh` in the flow. See
[`../dantotsus/a-poster-sized-on-the-toolbar-resized-at-every-scroll.md`](../dantotsus/a-poster-sized-on-the-toolbar-resized-at-every-scroll.md).

Safari honours it from iOS 27.3 (MDN browser-compat-data 8.1.9, read
2026-11-15). Below that, pragma's sheets pad themselves above the keyboard with
the `--visual-viewport-height` React Aria keeps on their overlay, and
`keyboard-reveal.adapter.ts` brings its fields into view. Never place a fixed bar
from `visualViewport`, which `borso/no-visual-viewport-in-layout` refuses: after a
bounce or a return to the app its figures match no screen, and pragma's tab bar
followed them off it. Place the bar with `pinned bottom-0` and hide it while typing. See
[`../dantotsus/the-tab-bar-moved-by-the-script-that-placed-it.md`](../dantotsus/the-tab-bar-moved-by-the-script-that-placed-it.md).

Chromium here opens no keyboard and has no rubber-band bounce, so these states
never occur in the sandbox. The simulator opens the keyboard:

| State on an iPhone | What moves | What broke when it was forgotten |
| --- | --- | --- |
| Keyboard open on a page | `visualViewport.height` shrinks, `offsetTop` grows as the page scrolls over the keyboard | Bars drifted up the screen (#331) |
| Keyboard open on a field inside a sheet | The sheet shrinks, the field stays where it was | The setlist note was hidden under the keyboard (#332) |
| Bounce past the top or the bottom of the page | `offsetTop` leaves the range 0 to keyboard height, with no keyboard open | The tab bar rose at the top (#333) |
| Bounce while a sticky header holds a horizontal strip | The compositor can drop the strip's layer | The filter chips vanished after a bounce (#337) |
| Back from another app, home-screen app | `innerHeight` changes after the last `visualViewport` event, so a gap written on that event stays stale until the next resize | The tab bar sat 45 px below the visible bottom (Sentry `ScreenPlacementBreach`, 2026-11-30). CSS alone places the bars since |
| Boxes read with the keyboard open | On iOS `getBoundingClientRect` counts from the visible screen, so an element at `top: 0; position: fixed` reads `-offsetTop`. Chromium counts from the layout viewport. `documentElement`'s top plus `visualViewport.pageTop` minus `offsetTop` is where the layout viewport starts in both | pragma's `ScreenPlacementBreach` compared a field's box with `offsetTop` as it came, so it reported a field in sight and missed one under the keyboard. `layoutSpanOf` converts the box first |
| Page pinched by two fingers | `innerHeight` shrinks, and `clientHeight` and a `fixed` element keep the layout. `visualViewport.scale` can stay at an older value once the fingers are up, so read the zoom as `clientWidth` over `visualViewport.width` | The alarm compared a bar with `innerHeight` and reported one in place |
| Page pinched below its width and held there | `innerHeight` grows past the screen, 1020 for 714, and at the top of the page `offsetTop` goes negative. A `fixed` element ends at their sum. | The alarm took `innerHeight` for the bottom of the layout and reported a bar in place |
| Keyboard closing on iOS 26.2 and 27.2 | For 421 to 499 ms, `offsetTop` and `height` still give the open keyboard, `fixed` elements are already back, and no event says so | Only the top of a `fixed` element, read in each frame, tells it. A timer reads it up to a frame late |
| Page pulled down from its top in Safari | `innerHeight` shrinks and `visualViewport.height` does not. A long pull reloads the page | Not seen in an app |
| Tab sent to the background, then back | Safari drops the tab's WebGL context, and a canvas with no `webglcontextlost` handler stays blank | The home galaxy showed the bare page colour `#05070d` (#472) |

The lost context is reproducible here, though the backgrounding is not.
`canvas.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()`
drops it, and `restoreContext()` brings it back. `agent-browser tab new`, then
`tab t1`, fires a real hidden-then-visible `visibilitychange` (measured on
PR #472). See
[`../dantotsus/the-stars-that-did-not-survive-a-background-tab.md`](../dantotsus/the-stars-that-did-not-survive-a-background-tab.md).

#337 turned pragma's document bounce off, and #343 turned it back on. Below
`lg` the page header and the tab bar are fixed, so the bounce moves only the
content. pragma also reports to Sentry, as `ScreenPlacementBreach`, a tab
bar whose rectangle leaves the bottom of the layout viewport or a focused field
the keyboard hides (`screen-placement.adapter.ts`). A bar iOS draws elsewhere
while its rectangle stays put is not reported, so look at a picture. Search Sentry for it before closing an
iOS screen fix.

Every site sends its User-Agent to Sentry, and pragma, talos and banana-rush
tag `display.mode` as `standalone` or `browser`. On an iPhone, read
`browser.version`, the real Safari version. `os.version` says 18.x on every
iOS from 26, because Safari freezes it in the User-Agent (WebKit bug 298473,
read 2026-11-15).

## A real tap in the sandbox

```bash
scripts/phone.sh start http://localhost:5174/
scripts/phone.sh touch '[aria-label="Stop"]'
scripts/phone.sh stop
```

`touch` sends `Input.dispatchTouchEvent` at a 375 × 812 mobile viewport with
touch emulation, so the page sees `pointer: coarse` and a click with
`pointerType: "touch"`, and it exits 1 unless the touch reached the element.
See [`driving-previews-with-agent-browser-and-argent.md`](./driving-previews-with-agent-browser-and-argent.md).

## Device profiles we check

| Profile | Width | Height | Pixel ratio | Pointer |
|---------|-------|--------|-------------|---------|
| iPhone SE | 375 | 667 | 2 | coarse |
| iPhone 15 Pro | 393 | 852 | 3 | coarse |
| Pixel 8 | 412 | 915 | 2.6 | coarse |
| Desktop reference | 1280 | 800 | 1 | fine |

375 pixels is the floor every screen has to render at, per
[`docs/standards/05-frontend-architecture.md`](../standards/05-frontend-architecture.md).

## What counts as a failure

The page body scrolls horizontally, which you measure with
`document.documentElement.scrollWidth > document.documentElement.clientWidth`.
Wide content is allowed to scroll inside its own container, and the body is not.

Text or a control is clipped, or two elements overlap. A tap target is smaller
than about 44 by 44 CSS pixels. Content sits behind a fixed header or a bottom
bar. Something is reachable only by hovering. The console reports an error, or a
request fails.
