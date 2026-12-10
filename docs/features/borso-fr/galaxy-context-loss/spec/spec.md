# The home galaxy survives a lost WebGL context

## Why

A visitor on an iPhone opened `borso.fr` and saw the title on a flat background, with no stars.
The screenshot's background pixels are exactly `#05070d`, the page colour (measured).
The Galaxy canvas is opaque and clears to `#000000`, so the canvas was not painting at all.

iOS Safari drops the WebGL context of a tab it sends to the background.
`Galaxy.tsx` listened for no context event, so the canvas stayed blank until a reload.
Forcing `WEBGL_lose_context.loseContext()` on the live site in Chromium at iPhone size gives the same blank screen, and `restoreContext()` does not bring the stars back (measured).

## Behaviour

1. On load, the home page shows the moving star field, on a phone and on a desktop.
2. When the WebGL context is lost, the page asks the browser to restore it (`preventDefault` on `webglcontextlost`) and stops its frame loop.
3. When the browser restores the context (`webglcontextrestored`), the Galaxy rebuilds its renderer on a fresh canvas and the stars show again.
4. When the page becomes visible again (`visibilitychange` or `pageshow`) with a lost context, the Galaxy rebuilds the same way, because iOS does not always fire `webglcontextrestored`.
5. The rebuilt field keeps the same parameters, the reduced-motion pause and the Jump.

## Out of scope

- The shaders, which stay verbatim.
- Any fallback for a device that cannot create a WebGL context at all.

## Proof

- A browser pass at 375 px: load, force the context loss, check the canvas is blank, then dispatch `visibilitychange` or restore the context, and check stars render again.
- A real iPhone backgrounding the tab is a device check this sandbox cannot run. It is a gap under *Validation*.
