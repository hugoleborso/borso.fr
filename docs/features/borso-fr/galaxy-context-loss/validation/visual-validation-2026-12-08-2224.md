# Visual validation — The home galaxy survives a lost WebGL context

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Dev URL: http://localhost:5173/
- Run at: 2026-12-08T22:30:20Z
- Tooling: agent-browser 0.41.2

## Assertions

The forced loss uses `WEBGL_lose_context.loseContext()` on the live canvas. Star presence is measured on each screenshot as the share of pixels with R+G+B > 150 (the title alone gives 1.90 % at 375 px and 3.19 % at 1280 px). Motion is measured as pixels that changed between two screenshots 1.5 s apart. The frame loop is measured by wrapping `window.requestAnimationFrame` and counting calls over 1 s. `scripts/browser/broken-images.sh` passed after every screenshot.

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| 01 | Behaviour 1 | On load, the home page shows the moving star field, on a phone | Viewport 375 x 812, open, two screenshots 1.5 s apart | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-08-2224/01-phone-load-a.png`, `.../01-phone-load-b.png`. Stars 2.19 % and 2.23 %, 33 793 pixels changed between frames | PASS |
| 02 | Behaviour 1 | On load, the home page shows the moving star field, on a desktop | Viewport 1280 x 800, open, two screenshots 1.5 s apart | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-08-2224/02-desktop-load-a.png`, `.../02-desktop-load-b.png`. Stars 3.78 %, 176 616 pixels changed | PASS |
| 03 | Behaviour 2 | When the WebGL context is lost, the page asks the browser to restore it (`preventDefault` on `webglcontextlost`) | Listener added on the canvas after the app's, then `loseContext()` | `event.defaultPrevented = true` on `webglcontextlost` | PASS |
| 04 | Behaviour 2 | ...and stops its frame loop | Count rAF calls over 1 s after the loss | Before loss 35 to 41 over 1 s. After loss `{"before":60,"after":60,"isLost":true}` | PASS |
| 05 | Proof | After the forced loss, the canvas is blank | Screenshot at 375 px after `loseContext()` | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-08-2224/03-phone-lost.png`. 98.0 % of pixels are `rgb(6,8,14)`, the page colour, stars 1.90 % (title only). Desktop `.../09-desktop-lost.png`, 3.19 % | PASS |
| 06 | Behaviour 3 | On `webglcontextrestored`, the Galaxy rebuilds its renderer on a fresh canvas | Tag the original canvas `data-vv=original`, lose, `restoreContext()`, probe canvases | One canvas, untagged (a new element), 375 x 812, its context not lost. The original is detached | PASS |
| 07 | Behaviour 3 | ...and the stars show again | Screenshots 1.5 s apart after restore, at 375 px and 1280 px | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-08-2224/04-phone-restored-a.png`, `.../04-phone-restored-b.png` (stars 2.23 %, 33 342 pixels changed). `.../09-desktop-restored.png` (stars 3.81 %). rAF 71 to 78 over 1 s | PASS |
| 08 | Behaviour 4 | On `visibilitychange` with a lost context, the Galaxy rebuilds the same way | Lose, no restore, dispatch `visibilitychange` on `document` | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-08-2224/05-phone-lost-before-visibility.png` (1.90 %), then `.../05-phone-after-visibilitychange.png` (2.29 %). Fresh untagged canvas, rAF 14 to 20 over 1 s | PASS |
| 09 | Behaviour 4 | On `pageshow` with a lost context, the Galaxy rebuilds the same way | Lose, no restore, dispatch `pageshow` (`persisted: true`) on `window` | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-08-2224/06-phone-after-pageshow.png`, stars 2.18 %. Fresh untagged canvas, rAF 16 to 23 over 1 s | PASS |
| 10 | Behaviour 4 | A real page hide then show with a lost context rebuilds the Galaxy | Lose, `tab new about:blank`, `tab t1` back | Real events recorded `["hidden","visible"]`. Fresh canvas, context not lost. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-08-2224/11-phone-after-real-tab-switch.png`, stars 2.18 % | PASS |
| 11 | Behaviour 4 | A `visibilitychange` without a lost context does not rebuild | Tag canvas, dispatch `visibilitychange` on a healthy page | Canvas still `data-vv=original`, one canvas | PASS |
| 12 | Behaviour 5 | The rebuilt field keeps the same parameters | Reduced motion (frozen frame). Screenshot before any loss, then after lose and restore, and diff | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-08-2224/08-reduced-motion-before-loss.png` vs `.../07-reduced-motion-restored-a.png`: 0 pixels differ. Unpaused, star share 2.19 to 2.23 % before and 2.18 to 2.29 % after | PASS |
| 13 | Behaviour 5 | The rebuilt field keeps the reduced-motion pause | `set media light reduced-motion`, lose then restore, and lose then `visibilitychange`, sampling the canvas each frame | Before loss, mean 24.01 on every frame, diff 0. After restore, 24.01, diff 0. After visibilitychange, 24.01, diff 0. Screenshots 1.5 s apart, `.../07-reduced-motion-restored-a.png` vs `-b.png`: 0 pixels differ | PASS |
| 14 | Behaviour 5 | The rebuilt field keeps the Jump | Open the menu, `click()` the "Maman" link, sample the canvas each frame (mean brightness, frame-to-frame diff) | No click, diff per frame 6.1 to 7.1. After lose and restore, `body.jumping` is true and diff goes from 6.7 to 13.77. After lose and visibilitychange, diff goes from 6.8 to 13.1, then 19.94, and mean from 19.5 to 28.4 | PASS |
| 15 | Edge, repeated loss | Three loss, restore, `visibilitychange` and `pageshow` cycles leave one working canvas | Loop three times in one page script | Each cycle `{"canvases":1,"newCanvas":true,"lost":false}`. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-08-2224/10-phone-after-three-cycles.png`, stars 2.29 % | PASS |
| 16 | Edge, resize | The rebuilt canvas follows a viewport resize | After a rebuild, viewport 414 x 896 | Canvas 414 x 896, rect `[0,0,414,896]` | PASS |
| 17 | Edge, dark scheme | Rebuild works under `prefers-color-scheme: dark` | `set media dark`, lose, restore, screenshot | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-08-2224/12-dark-restored.png`, stars 2.37 % | PASS |
| 18 | Edge, 375 px layout | No element passes the right edge at 375 px, in the one locale shipped (`fr`), menu closed and open, after rebuilds | Overflow script on `body *` | `[]` both times | PASS |
| 19 | Edge, console | No console error during loss and rebuild | `agent-browser errors` after each scenario | Empty every time | PASS |
| 20 | Proof | A real iPhone backgrounding the tab brings the stars back | No iOS Safari device in this sandbox | None | UNVERIFIABLE |

## Notes

- Row 20: the spec names this a device check the sandbox cannot run. Rows 08 to 10 cover the same event paths in Chromium, including a real hidden then visible transition by switching tabs. Two things are untested: whether iOS Safari fires `visibilitychange` or `pageshow` after it drops the context, and whether the rebuild succeeds on iOS WebGL.
- Observed, not a finding: after `restoreContext()`, a probe listener left on the detached original canvas saw a second `webglcontextlost` with `defaultPrevented = false`. That canvas is gone from the DOM, and the visible canvas is a fresh one with a live context (rows 06 and 07).
- Headless Chromium ran the frame loop at about 5 frames per second (measured). Row 14 rests on one to two frames sampled inside the 420 ms jump before navigation. Each run showed the frame diff at least doubling against the cruising baseline.

## Verdict: PASS_EXCEPT_UNVERIFIABLE
