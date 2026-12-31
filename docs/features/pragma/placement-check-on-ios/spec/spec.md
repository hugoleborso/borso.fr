# The placement check reports only what a member cannot see

## Who it is for

The operator, who reads Sentry to learn that a bar or a field left the screen of a member's phone. A false report hides the true ones. The quality board holds pragma to zero production Sentry errors (`docs/quality/targets.md`).

The go is the standing order of the scheduled run « Main propre et Sentry », which names `BORSOFR-S` first. It covers a draft pull request, not the merge.

## Evidence

- `BORSOFR-S`, event `01d35a6394f74d18b07f909fc9db0de5`, 2026-12-26 10:48 UTC, iPhone, Safari 27.2, installed app, release `eb7bb13e5`: tab bar at `top 373, bottom 430`, visible area `top 79, bottom 509`, layout height 682. The visible area is 430 px high. The bar ends 430 px below the top of the visible screen, so it was in place, and the difference of 79 px is `offsetTop`.
- Measured on 2026-12-31 in Safari on an iPhone 17 simulator, `https://pragma-music.fr/recover` with the keyboard open ([run](https://github.com/hugoleborso/borso.fr/actions/runs/52910691577)): `offsetTop` 62, `pageTop` 62, an element at `top: 0; position: fixed` reads `top: -62`, and the document reads `top: -62`. Scrolled by 150 px more, all four read 212. So Safari on iOS measures boxes from the visible screen, not from the layout viewport.
- `68ca5384` is the same false report for a field: `181 to 225` on a screen 379 px high, so in sight, reported as hidden with an `offsetTop` of 255.
- `ad97d626` came from a bounce: `offsetTop` 38 with no keyboard, bar at 764 on a layout of 764. It does not tell what iOS measures boxes from during a bounce, and no bounce was measured on the simulator.
- The bars stale after a return to the app (`160e0e25`, `6f66e202`, `offsetTop` 0) were real. `9bc2d78d6` rewrites their place since 2026-12-22, and no event of that kind came after it.

## Behaviours

1. On an iPhone whose visible screen is offset by the keyboard, a tab bar resting on the bottom of the visible screen is not reported.
2. In the same state, a focused field in sight is not reported.
3. In the same state, a tab bar left under the keyboard is still reported, with its place, the visible area and the layout height in the same coordinates.
4. In a browser that measures boxes from the layout viewport, such as Chromium, the check answers as before.
5. While the page bounces past its top or its bottom by more than the tolerance of 2 px, the check waits and reports nothing. The scroll that ends the bounce starts it again, so a bar still out of place is reported then.
6. No screen changes. The bars are placed by `visual-viewport.adapter.ts`, which this change does not touch.

## Success

| What people do | Query | Baseline (value, date) | Threshold | Checked how many days after production |
| --- | --- | --- | --- | --- |
| Members use the installed app on an iPhone and no placement is reported falsely. No table holds it, so the figure is Sentry's count | `is:unresolved ScreenPlacementBreach`, events with a non-zero `visible.top` on iOS | 1 since `9bc2d78d6`, read 2026-12-31 | 0 | 14 |

## Out of scope

- Why a phone shows a visible area of keyboard height with no field focused, as in `01d35a63`. The event cannot tell a keyboard closing from a value iOS left behind.
- A phone that keeps an `offsetTop` past its edge with no keyboard and no further scroll. The check stays silent there until the next scroll, resize or focus.
- The simulator driver (`scripts/browser/iphone-run.ts`), which also subtracts `offsetTop`. The same tap with the keyboard open failed on `main` ([run](https://github.com/hugoleborso/borso.fr/actions/runs/52916605045)) and with that line corrected ([run](https://github.com/hugoleborso/borso.fr/actions/runs/52916605021)), on the same Appium calibration error, so the correction showed no gain there. It let one tap through on a substitute page ([run](https://github.com/hugoleborso/borso.fr/actions/runs/52917878422)).
- A page zoomed by the member. Its offset passes the limit of an unzoomed page, so the check takes it for a bounce and stays silent.
