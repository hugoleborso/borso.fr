---
summary: 'A canvas whose host is hidden with `display: none` gets a 0 by 0 resize; a scene that takes it draws nothing, even after the host shows again, so skip a resize to an empty host.'
triggers:
  paths:
    - 'apps/pragma/site/src/lib/stage-scene.adapter.ts'
    - 'apps/pragma/site/src/components/organisms/GearStageBoard.tsx'
    - 'apps/borso-fr/site/src/components/organisms/Galaxy.tsx'
    - 'apps/talos/site/src/lib/around-canvas.hook.ts'
    - 'apps/last-loop-lepin/site/src/components/organisms/CourseMap.tsx'
---

# A canvas host hidden with `display: none` measures zero

PR #525 hid Pragma's 3D stage on the Channels tab with `display: none` and kept
it mounted, so the scene would not reload on return. The first build drew a
flat dark stage after a tap on a channel, until a reload (visual validation
`docs/features/pragma/channel-sheet-tab/validation/visual-validation-2026-12-17-1834.md`,
rows 06 and D1).

What happened, from the report and the fix commit `a8ae71e28`:

- Hiding the host fires the `ResizeObserver` with a 0 by 0 box (measured, the
  canvas was 0 by 0 while Channels showed).
- The scene passed that size to `renderer.setSize` and an aspect of 0 to the
  camera (inferred from the fix, which removed the symptom).
- The tap started the camera's flight from that aspect before the host showed
  again, and the stage stayed blank. A plain switch back to the Gear tab did not
  break it, because no flight started while hidden.

The fix keeps the last size. `fitHost` in `stage-scene.adapter.ts` returns
early when `Math.min(host.clientWidth, host.clientHeight)` is 0, and a test
pins that a host 400 wide and 0 tall leaves the size alone.

## When you hide a canvas host

- Guard every resize handler against a zero side, not only against both sides
  at zero. A mutation test caught the `Math.max` version surviving on PR #525.
- Check it in a browser with the action that runs while hidden, here a tap
  that flies the camera. A tab switch alone passed.
- Unmounting instead avoids the trap but reloads the scene on return.
