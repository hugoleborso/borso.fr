---
date: 2026-12-01
introduced-at: implementation
detected-at: production
severity: high
related-pr: '#451'
fix-commits: [self]
eradication-level: 1
eradication-paths: [packages/shared/build/browser-floor.config.ts, apps/talos/vite.config.ts, apps/pragma/vite.config.ts]
time-to-detect: unknown
tags: [pragma, talos, css, tailwind, vendor-quirk, frontend]
zone: apps/pragma/site/src/styles/tokens.css
weak-point: none
recurs: none (the iPhone entries before it are layout and viewport defects, this one is a CSS feature the engine does not know)
---

# A black screen on Safari 16 from a colour function

## User impact

A band member opened pragma on an iPhone 11 on iOS 16.6.1 and saw a black screen.

| | Seen | Expected |
| --- | --- | --- |
| pragma on iOS 16.6.1 | No palette at all. The page drew black (operator's report, relayed in the brief of PR #451) | The same palette as on any later iPhone |
| Sentry for iOS 16.6.1, 30 days | No JavaScript error (PR #451's *Notable*, measured by that session) | The bundle ran, so nothing in Sentry pointed at CSS |
| talos's build on `main` before this sweep | 55 `light-dark()` in `dist/assets/*.css` (measured with `vite build`) | 0 |

## Causal chain

- pragma drew no colour on Safari 16.6.
  - Why? Every colour token was `light-dark(<light>, <dark>)`, and Safari supports it only from 17.5. Safari drops each declaration it cannot parse, so no token had a value.
    - Why did the build ship `light-dark()`? Tailwind's optimizer lowers CSS for Safari 16.4 but passes `exclude: Features.LightDark` (`node_modules/@tailwindcss/node/dist/index.mjs`, `optimize()`, logged by the shipping session).
    - Why did nothing else lower it? No app declared which browsers it supports. `apps/pragma/vite.config.ts` and `apps/talos/vite.config.ts` set no `target` and no `cssTarget`, and Vite's default CSS minifier does not lower colour functions.
  - Why was it found by a band member? Every check runs on the sandbox's Chromium, which supports `light-dark()`. The black screen threw no error, so Sentry stayed silent.

## Root cause of occurrence

*Thought Tailwind's build makes its CSS safe for the browsers it targets. Actually Tailwind excludes `light-dark()` from that lowering, and no app named its oldest browser for anything else to lower to.*

Machine: the browser floor lived nowhere. Each app's build inherited whatever its tools defaulted to.

## Detection failure causes

- **Validation:** `/visual-validation` drives Chromium only ([`../knowledge/agentic-device-testing.md`](../knowledge/agentic-device-testing.md)), and Chromium parses `light-dark()`.
- **Monitoring:** a dropped CSS declaration raises no error, so Sentry had nothing to report.
- **Build:** no step compares the built CSS with an oldest browser, because none was declared.

## Countermeasure

PR #451 set `target`, `cssTarget` and `cssMinify: 'lightningcss'` in pragma's `vite.config.ts` at a Safari 16.4 floor. Lightning CSS then rewrites each `light-dark()` into two custom properties that `prefers-color-scheme` and `color-scheme` switch.

## Eradication

**Type:** structural impossibility (level 1), for every app that writes `light-dark()`.

The floor now has one home, `@borso/shared/build/browser-floor`, and both apps that write `light-dark()` build from it. Before this sweep pragma held its own copy and talos had none.

```ts
export const OLDEST_SUPPORTED_BROWSERS = ['es2020', 'safari16.4', 'ios16.4', 'chrome111', 'firefox128'];
```

```ts
build: {
  target: OLDEST_SUPPORTED_BROWSERS,
  cssTarget: OLDEST_SUPPORTED_BROWSERS,
  cssMinify: 'lightningcss',
},
```

Tried on talos. Before, `vite build` shipped 55 `light-dark()`. After, it ships 0, and talos's `:root[data-theme=dark]` rule carries `--lightningcss-light: ;--lightningcss-dark:initial`, so the theme switch still works (measured). pragma's build also ships 0 (measured).

Similar instances, found with `grep -lE 'light-dark\(' apps/*/site/src/**/*.css`: pragma and talos only. The other apps write no `light-dark()` today. The next app that adds one meets [`../knowledge/tailwind-v4-theme-and-preflight-traps.md`](../knowledge/tailwind-v4-theme-and-preflight-traps.md), which `tokens.css` and `vite.config.ts` trigger and which names the shared floor.

No library was added. Lightning CSS is already installed, because Tailwind depends on it, and the eradication removes pragma's private copy of the floor.

| Way | Run | Result |
| --- | --- | --- |
| A function the oldest browser does not have, which no build target rewrites, in [Skull King: the home page shows the crash screen instead of the Play button](./the-sort-the-browser-did-not-have.md) | `pnpm --filter @borso-app/talos exec vite build`, then each screen of its walk in Chromium 109, 43 of 132 break | passes |
