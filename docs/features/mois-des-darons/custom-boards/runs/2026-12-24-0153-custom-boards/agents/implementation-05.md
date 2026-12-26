---
status: done
summary: A board draws its bubbles, heat maps and 3D bars, and the 3D bars turn under a finger, a mouse or the keyboard.
artifacts:
  - apps/mois-des-darons/site/src/lib/board-data/board-crossing.core.ts
  - apps/mois-des-darons/site/src/lib/board-data/board-bubbles.core.ts
  - apps/mois-des-darons/site/src/lib/board-data/INVARIANTS.md
  - apps/mois-des-darons/site/src/lib/sideways-drag.hook.ts
  - apps/mois-des-darons/site/src/components/organisms/BoardBubbles.tsx
  - apps/mois-des-darons/site/src/components/organisms/BoardCrossing.tsx
  - apps/mois-des-darons/site/src/components/organisms/BoardHeat.tsx
  - apps/mois-des-darons/site/src/components/organisms/BoardBars3d.tsx
  - apps/mois-des-darons/site/src/components/atoms/bubble-names.utils.ts
  - apps/mois-des-darons/site/src/components/atoms/bubbles-drawing.utils.ts
  - apps/mois-des-darons/site/src/components/atoms/heat-drawing.utils.ts
  - apps/mois-des-darons/site/src/components/atoms/bars-3d-drawing.utils.ts
  - apps/mois-des-darons/site/src/components/atoms/axis-names.utils.ts
  - docs/features/mois-des-darons/custom-boards/spec/spec.md
---

Measured on this slice: `test:core --changed` 382 tests passed, every changed pure file at 100 % coverage. Mutation on the new pure files and on the changed series, wording and scale files left no survivor. Two mutants are disabled in `bubble-names.utils.ts`, with their reason: two early stops that save time and change no result. No API or domain file changed, so `test:e2e` did not run. Site build 825.12 kB, 260.57 kB compressed, against 807.18 and 254.12 after slice 4.

Opened in the browser at 375 by 667 and 1280 by 720 with six boards written to stress the drawings and the two seeded boards that hold them, each on 24 January and in December. The page of each stress board is exactly the size of the screen, and a script that compares the boxes of the texts found none outside its drawing and none over another. 3D bars were opened at nine angles.

With `scripts/phone.sh` on 3D bars, a sideways swipe turned them and sent no click, a vertical swipe did not turn them, and a tap sent one click. The enlarged view does not exist yet, so gate 7 of the plan stays with slice 6.

Placing the names of 31 bubbles takes at most 20 ms here, in Node, and 9 bubbles about 5 ms. The cost on a phone is unknown.

What slice 6 builds on:

- `Bars3dDrawing.tsx` cancels the click that ends a drag before it leaves the drawing. The tap that enlarges must therefore listen on an ancestor. That ancestor cannot be a `<button>`, because the drawing holds a range input.
- `BoardBubbles.tsx` and `BoardCrossing.tsx` compute their frame at each render. Compute it once above the position before playing a slider: `composeBubblesFrame` and `composeCrossingFrame` read every position.
- `readCrossing` gives `null` for a pair not reached by the slider, or without a goal. The table of values must tell it apart from 0.
- Names cut or counted in a cell are owed whole in the enlarged view.

Ten delegated rows join the spec, from the names of the bubbles to the cells a slider has not reached.
