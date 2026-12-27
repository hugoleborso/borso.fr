---
status: done
summary: Every land tile of the board is a rendered picture of its terrain on one seamless sand, and falls back to its plain colour with its number when the pictures do not load.
artifacts:
  - apps/archipel/art/figures/tiles.py
  - apps/archipel/art/figures/pack.py
  - apps/archipel/art/figures/render.py
  - apps/archipel/site/src/assets/board-tiles.webp
  - apps/archipel/site/src/lib/board/tile-atlas.core.ts
  - apps/archipel/site/src/lib/board/figure-images.store.ts
  - apps/archipel/site/src/components/molecules/PaintedTile.tsx
  - apps/archipel/site/src/components/molecules/SandBed.tsx
  - apps/archipel/site/src/components/organisms/BoardDrawing.tsx
---

The sand of a tile is three pictures, laid layer by layer over the whole land: the beach with its edge, the flat sand that hides the edges of the neighbours, and the shade of the slab.

Measured on this tree:

- `board-tiles.webp` weighs 96,248 bytes at quality 82, for seven terrains and the three layers of sand at 480 px a unit. At quality 75 it weighs 83,020 bytes.
- 687 changed core tests passed before one more test and a few formatting changes, and the file with the new test passes after them. 130 browser tests pass. The mutation score of the changed files is 100.
- `base`, `base-sea` and `large-sea` were shot at 375 px, `base` and `large-sea` at 1280 px, and the page check printed nothing. All were looked at but `base-sea`. The base board was also looked at with the tile sheet blocked, and with a tile lifted for the robber. The `cities` and `large` fixtures were not opened.

What the next slices find:

- The board no longer waits for the tiles. It appears once the pieces are loaded, with plain hexagons until the tile sheet is there. A sheet that fails is not asked again before the page reloads.
- The seven terrain colours of `tokens.css` are now those of `tiles.py`. The sails of the ports read them, so they changed too.
- The tokens of a large board hide most of the scenery on a phone, because their radius follows the smallest font. Slice 3 draws the tokens again.
- A hidden tile keeps its slab, its sand and its shade, as before. Slice 3 gives it the mist, and `SandBed` then reads `shoreCentres`.
- `Shoreline` keeps its foam and its shoals until slice 4. Its two layers of sand are gone, and so are the drawn glyphs and gradients of the tiles.
- `TileSlab` and `MARK.tile` serve the hidden tile alone, but for `face` and `beach`, which the plain colours use, and `thickness`, which `Shoreline` reads.
- The large logo is not rendered yet. `tiles.py` has the pieces of its scenery, which take a size.
