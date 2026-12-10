# pragma shows its colours on Safari 16 and keeps its bottom bars in place after an app switch

## Goal

Every band member sees pragma on an iPhone running iOS 16.4 or later. The tab
bar and the action strip stay at the bottom of the visible screen when the
member comes back to pragma from another app.

## Problem

### Black screen on iOS 16.6.1

A band member's iPhone 11 on iOS 16.6.1 shows pragma entirely black.

- The bundle runs on that phone. Sentry holds ScreenPlacementBreach events from
  `Mobile Safari 16.6` on 2026-11-28 (releases `9c780aa`, `fc73565`), and no
  JavaScript error from iOS 16.6.1 in 30 days (measured, Sentry `borsofr`).
- Every colour token in `apps/pragma/site/src/styles/tokens.css` is written as
  `light-dark(light, dark)`. Safari supports `light-dark()` from 17.5. The built
  CSS holds 51 of them (measured, `grep -o 'light-dark(' dist/assets/index-*.css`).
  On Safari 16 each token is invalid, so every `bg-*`, `text-*` and `border-*`
  falls back to the canvas. In the dark system theme that canvas is black.
- Tailwind 4.3 lowers CSS for Safari 16.4 but excludes `light-dark()` on
  purpose (`exclude: ...Features.LightDark` in `@tailwindcss/node`, read this
  session). Vite's default esbuild CSS minifier does not lower it either.
- `URL.canParse` (Safari 17.0) is called without a guard in
  `domain/band-link.core.ts` and `band-link-form.core.ts`. On Safari 16 the Groupe
  page throws as soon as a band link renders.

### Bar mid-screen after an app switch

On the operator's iPhone (standalone, dark theme), the bottom bars sit in the
middle of the screen after returning from another app, then move back after a
few seconds.

- Both the tab bar (`BottomTabBar`) and the action strip (`BottomActions`) sit at
  `bottom: var(--visual-viewport-bottom-gap)`, so they move together. The
  Sentry events measure the tab bar.
- `visual-viewport.adapter.ts` writes that gap from `innerHeight` and
  `visualViewport`, and rewrites it only on `visualViewport` `resize` and
  `scroll`.
- Event `e95ccd2b` (2026-11-30, `/app`, standalone, Safari 18.7.5): tab bar 507
  to 564 px, visible area 0 to 519 px. With `offsetTop` 0 the adapter places the
  bar's bottom at the visible bottom of the moment it wrote the gap. A bar 45 px
  lower means `innerHeight` changed after the last `visualViewport` event
  (inferred). `/app` renders no text field of its own (read `HomePage.tsx`), so
  this shrink is not the keyboard (inferred).

## Behaviour

1. pragma's build declares one browser floor: Safari and iOS 16.4, the floor
   Tailwind 4 needs. The CSS minifier is Lightning CSS at that floor, so
   `light-dark()` and any later CSS syntax are lowered for it.
2. On a phone at or above the floor, the light and dark palettes follow the
   system theme as they do today.
3. Lowered tokens resolve once on `:root`, where `light-dark()` resolved per
   element. Scene Mode is dark in every system theme, so what it draws reads
   fixed `stage-*` tokens: the `stage` button variants' focus ring
   (`stage-focus`), the transition strip's focus ring, its card's backdrop
   (`stage-scrim`) and its warning (`stage-warn`). Under a light system theme a
   stage focus ring is `#8db2e699`, where the stage buttons outside the
   transition strip drew the light `#2d5fa080` before, about 1.6:1 on
   `stage-bg` (computed in the first technical validation).
4. Band link checks parse the address with `new URL` inside a `try`, so they
   work on Safari 16.
5. The bottom gap is rewritten on every event that changes either value it
   reads: `visualViewport` `resize` and `scroll`, window `resize`,
   `pageshow`, and `visibilitychange` back to visible.
6. A ScreenPlacementBreach event also carries `innerHeight`, so a breach that
   survives this fix names the stale value.

## Acceptance

- `grep -c 'light-dark(' dist/assets/index-*.css` prints 0 after `pnpm build`.
  The dark palette still applies under `prefers-color-scheme: dark` in Chromium
  at 375 px.
- The built main chunk calls no `URL.canParse` outside a feature check.
- A unit test changes `innerHeight` and fires a window `resize`, then a
  `pageshow`, then a `visibilitychange`, and reads a fresh gap each time. It
  fails on `main`.

Only a device can confirm the rest. The member's iPhone 11 on iOS 16.6.1 must
show the palette. The operator's iPhone must keep the bars at the bottom after
an app switch. The screen-placement alarm staying silent in Sentry is the
production check.

## Out of scope

A polyfill for JavaScript APIs newer than the floor. The other apps' builds.
The keyboard emulation itself, which stays for Safari below 27.3.
