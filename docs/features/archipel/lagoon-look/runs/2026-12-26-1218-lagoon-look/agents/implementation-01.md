---
status: done
summary: The board and all its pieces are seen from 22 degrees instead of 38, and every opened board still shows its tiles, numbers and ports whole.
artifacts:
  - apps/archipel/art/figures/lib.py
  - apps/archipel/art/figures/harbour.py
  - apps/archipel/art/figures/blockers.py
  - apps/archipel/site/src/assets/figure-bodies.webp
  - apps/archipel/site/src/assets/figure-shadows.webp
  - apps/archipel/site/src/lib/board/figure-atlas.core.ts
  - apps/archipel/site/src/lib/board/board-tilt.utils.ts
  - apps/archipel/site/src/lib/board/port-placing.core.ts
---

`board-tilt.utils.test.ts` reads `TILT` in `lib.py` and fails when the site's camera differs from it.

Three changes go beyond the angle, each because the new camera broke something:

- The sail of a port leans back further, and its ship stands `BERTH` further up the ground. The sail so keeps the box of `MARK.port`, where the site writes the rate. Slice 3 removes this ship.
- The skull of the pirate leans back. From 22 degrees only its crown showed.
- `DRIFT_WEIGHT.beyond` goes from 0.12 to 0.27. With 0.12, a port facing down moored 1.17 tiles off its coast to show its own piers. Slice 3 changes the shape of a port, so it measures this weight again.

Measured on this tree:

- Before any change, the settlement rendered at 38 degrees fell on the same box as the shipped atlas, so this Blender draws like the previous one.
- `figure-bodies.webp` went from 176,976 to 174,266 bytes and `figure-shadows.webp` from 34,712 to 35,296 bytes.
- 1,297 changed core tests and 130 browser tests pass. The mutation score of the changed files is 100.
- The five fixture boards were looked at in Chromium at 375 and 1280 px, with a weight of 0.28. With the final 0.27, only the large sea board was looked at, at both widths, and the page check of `agent-browser` printed nothing.
- No fixture board shows the pirate at sea. Its new picture was looked at alone, before packing.

Five test scenarios of `port-placing.core.test.ts` moved with the camera. The one on the last sweep now pushes the ship with a control, because no port goes that far for its piers any more.
