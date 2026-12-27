---
status: done
summary: One live sea now moves behind every screen of archipel and foams around the land of each board, and a phone says in the logs whether it draws it live, still or as a gradient.
artifacts:
  - apps/archipel/site/src/components/atoms/LagoonSea.tsx
  - apps/archipel/site/src/lib/sea/sea-canvas.adapter.ts
  - apps/archipel/site/src/lib/sea/sea-painter.adapter.ts
  - apps/archipel/site/src/lib/sea/sea-shader.utils.ts
  - apps/archipel/site/src/lib/sea/sea-map.utils.ts
  - apps/archipel/site/src/lib/sea/sea-noise.utils.ts
  - apps/archipel/site/src/lib/sea/sea-mode.core.ts
  - apps/archipel/site/src/lib/sea/sea-scene.store.ts
  - apps/archipel/site/src/components/organisms/sea-shore.hook.ts
  - apps/archipel/domain/table-entry.core.ts
  - apps/archipel/site/src/styles/tokens.css
---

The wood, the paper of the pages and the drawn coast are gone. Text that lies straight on the water is cream, and text on a card keeps its dark ink.

Measured on this tree:

- 922 changed core tests, 149 changed e2e tests and 130 browser tests pass, and the site builds. No mutant of the changed files survives.
- The new `ink-on-sea` reads at 4.5 to 1 or more on both blues of the sea. `on-dark` and a softer cream did not, so neither is used for text there.
- On this machine the map of 44 tiles took about 65 ms in Node, and the noises about 115 ms in a browser that draws WebGL on the processor. Both were timed before the last tidying of that code. No phone was measured.
- Home, lobby, game, victory, settings, groups, history, summary, statistics, replay, account, new game, rules and the not-found page were looked at at 375 px, and settings, summary, replay and the base board at 1280 px. The page check printed nothing.
- The still sea and the gradient after a lost context were looked at on the groups screen.

Choices the plan did not make:

- The sea draws one more image whenever the board moves, over the 30 per second, so the foam never leaves the shore. The ADR says so.
- A still sea keeps one moment of the wave, whatever makes it draw again.
- After a lost context the gradient stays until the page is loaded again.
- The bottom bar is a hair translucent. Behind a fully opaque bar, headless Chromium lost the top 68 px of the canvas. Whether a phone does it too is unknown.

Two browser tests changed:

- They run with 3D off, so they see the gradient. With the live sea drawn on the processor, five to seven layout tests failed on time, different ones each run. No browser test covers the live sea, only the screenshots above.
- The check that the light of the turn stays off the build tile crops 5 px in instead of 2. The three pixels that differed were water outside its round corner.

What the next slices find:

- `on-sea` and `on-panel` set the ink of all that lies inside them. A new card has to carry `on-panel`, or its text turns cream.
- The browser colours of `index.html` and of the manifest are still the old ones, for slice 6.
- `sand-deep` and `done-edge` were read by nothing before this slice, and stay for slice 12.
- A screen that shows an island, such as the home logo, calls `useSeaShore` with its land.
