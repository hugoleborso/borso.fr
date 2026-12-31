---
date: 2026-12-29
introduced-at: conception
detected-at: production
severity: medium
related-pr: '#331'
fix-commits: [self]
eradication-kind: check
eradication-paths: [lint-rules/fixed-is-pinned.js, lint-rules/no-visual-viewport-in-layout.js, packages/shared/styles/pinned.css, packages/shared/page-slide/page-slide.setup.ts, scripts/gates/stylesheet-contents.gate.ts]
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

- The bottom of the tab bar is at 430 px of 682, in `01d35a63`.
  - because its class places it at 173 px from the bottom of the page instead
    of -79 px, and the page, slid by 79 px, carries it. This is the line of
    defect, in `BottomTabBar.tsx`:

    ```tsx
    className="lg:hidden fixed bottom-(--visual-viewport-bottom-gap) inset-x-0 …"
    ```

    - because `writeBottomGap` computes `innerHeight` - (`offsetTop` +
      `height`), which is 682 - (79 + 430). iOS announces a `height` of 430 px
      after the return from Spotify, instead of 682. That it keeps the keyboard
      of the other application is a hypothesis.

      ```ts
      const bottomGap = visible === null ? 0 : host.innerHeight - visible.bottom;
      ```

      - because its author believed that `offsetTop` + `height` is always the
        bottom of the screen.

**Trigger.** Leave Pragma for Spotify, come back, scroll a setlist.
`apps/pragma/browser/bottom-bars.browser.test.ts` replays the figures.

## Root cause of occurrence

*Thought the bottom of the screen is at `visualViewport.offsetTop` + `height`,
actually it is at `innerHeight` + `offsetTop`, and `height` is what iOS believes
free above a keyboard, even one of another application.* (Material)

With the figures of `01d35a63`, the belief gives 79 + 430 = 509 px in the page,
which is 430 px on the screen. The right sum gives 761 px in the page, which is
682 px on the screen. On an iOS 27.2 simulator, a bar lowered by `offsetTop`
ends at 714 px of 714 after a scroll of 79 and of 303 px
([run](https://github.com/hugoleborso/borso.fr/actions/runs/52779408301)).

The author had seen the open keyboard alone, where the belief gives the bottom
of the visible area (inferred from #331).

## Detection failure causes

- **Trial in Chromium:** it opens no keyboard, so `offsetTop` is 0 and `height`
  is always true there. A forced gap of 300 px proved the subtraction only.
- **Trial on the iPhone:** #331 asked for one and merged before the answer.
- **Unit test:** it required the bar to end at `offsetTop` + `height`, which is
  the belief itself.
- **Monitoring:** the alarm judged the bar with the height that had misplaced
  it. It rang in `01d35a63` only because the page had slid.

## Options

| Option | Seen at | Result |
| --- | --- | --- |
| Leave `bottom-0` alone | ours, same simulator and Chromium | 635 px of 714 after a scroll of 79 px. With the figures of `01d35a63`, 603 px of 682, then 430 px after 252 px of scroll |
| `bottom-0`, lowered by `offsetTop` | [iOS 27.2 simulator](https://github.com/hugoleborso/borso.fr/actions/runs/52779408301) | 714 px of 714 after 79 and 303 px of scroll. 682 px of 682 with the figures of `01d35a63` |
| A page locked by `overflow: hidden`, with a list that scrolls inside | the layout of Borsouvertures, tried on Pragma | iOS still slides the page by 303 px when the field touched is low. The bar ends at 411 px of 714 |

## Countermeasure

The tab bar and the strip of page actions are at `bottom-0` and lowered by
`offsetTop`. `visualViewport.height` places neither of them any more.

## Eradication

No site can place an element from the height iOS announces, nor write `fixed`.
`pinned` holds the position and takes the slide of the page back, and
`followPageSlide` is its one reader. An entry of a site that never calls it, and
`fixed` in a class of an HTML page, are refused by `stylesheet-contents.gate.ts`.
`StudioRail.tsx` of Borso.fr keeps `fixed`, because it already animates
`translate`. So does `les-filles.html`, a page with its own style, no text field
and two decorations. A sheet still follows the keyboard
while a field is typed in, through the height React Aria keeps on its overlay.

**Reference:** the commit rewriting this file.

```diff
-      className="lg:hidden fixed bottom-(--visual-viewport-bottom-gap) inset-x-0 …"
+      className="lg:hidden pinned bottom-0 inset-x-0 …"
```

`rg -n "\bfixed\b" apps/*/site -g "*.{tsx,ts,css,html}"` found the similar cases in Pragma, Talos,
Archipel, Last Loop Lépin, Mois des darons and Borso.fr, all moved to `pinned`.

| Way | Run | Result |
| --- | --- | --- |
| The variable written again in `ToastViewport.tsx` of Talos | `pnpm exec oxlint` | refused |
| `md:fixed` in `UndoSnackbar.tsx` of Pragma | `pnpm exec oxlint` | refused |
| `fixed left-0 right-0 bottom-0` in `BottomNavigation.tsx` of Archipel | `pnpm exec oxlint` | refused |
| `while-typing:hidden` taken off `NavigationBar.tsx` of Mois des darons | `pnpm exec oxlint` | refused |
| `fixed` in a class of `index.html` of Borso.fr, and its Mondrian page without `followPageSlide` | `node --import ./scripts/typescript-resolve.mjs scripts/gates/run.ts` | refused |
| a page slid by 79 px with no keyboard, as on 26 December | `apps/pragma/browser/bottom-bars.browser.test.ts` | refused |
| a page slid as far as 430 px let it | `apps/pragma/browser/bottom-bars.browser.test.ts` | refused |
| an area taller than the layout | `apps/pragma/browser/bottom-bars.browser.test.ts` | refused |
| leave no blank under a sheet once the keyboard of an iPhone closes | `apps/pragma/browser/bottom-bars.browser.test.ts` | refused |
| The bar late behind the finger during a scroll, since the slide is written on each `scroll` event | `scripts/iphone.sh`, which scrolls by script and cannot show it | passes |
