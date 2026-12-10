---
date: 2026-12-09
introduced-at: implementation
detected-at: production
severity: medium
related-pr: '#14'
fix-commits: [1896466d, self]
eradication-level: 4
eradication-paths: [apps/borso-fr/site/src/components/organisms/Galaxy.test.tsx]
time-to-detect: about 7 months
tags: [frontend, webgl, mobile, vendor-quirk]
zone: apps/borso-fr/site/src/components/organisms/Galaxy.tsx
recurs: none (two-starfields-one-of-them-fake shares webgl and frontend, but it was two star fields on screen, not a context the page never rebuilt)
---

# The stars that did not survive a background tab

## User impact

The operator opened `borso.fr` on his iPhone on 2026-12-08 and asked where the stars were.

| | Seen | Expected |
| --- | --- | --- |
| Home page on an iPhone, back from another tab | The title on a flat background. Every sampled background pixel was `#05070d`, the page colour (measured on his screenshot) | The moving star field, painted on a canvas that clears to `#000000` |

## Causal chain

- The home page showed no stars, only the page colour.
  - The Galaxy canvas drew nothing, so the `#bg-canvas-wrap` colour showed through.
    - iOS Safari dropped the tab's WebGL context while it sat in the background.
      - The frame loop kept calling `renderer.render` on a lost context, which draws nothing.
        - The Galaxy listened for no context event, so it never built a new renderer. Before PR #472, `Galaxy.tsx` created its renderer once per mount:

```ts
const renderer = new Renderer({ alpha: isTransparent, premultipliedAlpha: false });
const renderingContext = renderer.gl;
```

Forcing `WEBGL_lose_context.loseContext()` on the live site, in Chromium at iPhone size, reproduced the screen. `restoreContext()` did not bring the stars back (measured on 2026-12-08).

## Root cause of occurrence

*Thought a WebGL canvas, once set up, keeps drawing for the page's lifetime, so a port of react-bits' harness was complete. Actually the browser can take the context away at any time, and a page must rebuild it before it draws again.*

MDN, `WebGLRenderingContext.isContextLost()` (read 2026-12-09): "returns a boolean value indicating whether or not the WebGL context has been lost and must be re-established before rendering can resume." The upstream `Galaxy.jsx` (`DavidHDev/react-bits`, `main`, 20,620 bytes fetched 2026-12-09) holds no `contextlost` or `contextrestored` listener, and the port kept its lifecycle as it was.

## Detection failure causes

- **Typing and linter:** a missing event listener is not a type or lint error.
- **Local validation:** a desktop Chromium never drops the context of a visible page, so every check on PR #14 and since drew stars.
- **CI:** `Galaxy.tsx` had no test at all (`vitest run --changed` found none on PR #472), because the component is a WebGL harness that jsdom cannot draw, and no one separated its lifecycle from its drawing.
- **Review:** ADR-2026-05-14T1341 judged the port on licence and fit. The lifecycle the upstream did not have was never on the list.
- **Monitoring:** a blank canvas throws no error, so Sentry heard nothing.

## Countermeasure

PR #472 (`1896466d`). The Galaxy calls `preventDefault` on `webglcontextlost` and stops its frame loop. It rebuilds its renderer on a fresh canvas on `webglcontextrestored`, and on `visibilitychange` or `pageshow` while the context is still lost, because iOS does not always fire the restore. Verified by the same forced loss, with stars back after both paths (measured), and by the visual validation report of PR #472.

## Eradication

**Type:** detection (level 4)

**Reference:** the commit adding this file. `Galaxy.test.tsx` mocks `ogl` and drives the context events through jsdom. It fails if the Galaxy stops asking the browser to restore a lost context, or stops rebuilding after a restore or a return to a visible page.

```diff
+ it('rebuilds its renderer when the page shows again with the context still lost', () => {
+   render(<Galaxy />);
+   setVisibility('hidden');
+   loseContext();
+   setVisibility('visible');
+   act(() => { document.dispatchEvent(new Event('visibilitychange')); });
+   expect(rendererCanvases.created).toHaveLength(2);
+ });
```

**Proof it can fail:** with the three `addEventListener` lines for `webglcontextlost`, `webglcontextrestored` and `visibilitychange` deleted from `Galaxy.tsx`, the suite reports `Tests 3 failed | 1 passed (4)`, with `expected [ <canvas></canvas> ] to have a length of 2 but got 1`. Restored, `4 passed`.

Level 1 and 2 were weighed. No maintained library owns this lifecycle for `ogl`, which leaves context loss to the page. A lint rule for "a file that creates a WebGL context listens for its loss" would guard one file, since this is the only one.

**Similar instances:** `grep -rln "new Renderer\|getContext('webgl\|WebGLRenderer\|from 'three'\|from 'ogl'" apps/*/site/src packages` finds only `Galaxy.tsx`.
