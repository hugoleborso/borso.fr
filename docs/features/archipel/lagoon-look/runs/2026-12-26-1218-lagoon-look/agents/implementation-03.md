---
status: done
summary: The number tokens, the ports and the hidden tiles of the board are rendered pictures in the proportions of the mockups. Ports are round signs with plank piers, and hidden tiles are a mist that drifts slowly and stands still under reduced motion.
artifacts:
  - apps/archipel/art/figures/tiles.py
  - apps/archipel/art/figures/pack.py
  - apps/archipel/site/src/assets/board-tiles.webp
  - apps/archipel/site/src/lib/board/tile-atlas.core.ts
  - apps/archipel/site/src/lib/board/board-port.utils.ts
  - apps/archipel/site/src/lib/board/port-placing.core.ts
  - apps/archipel/site/src/components/molecules/PortSign.tsx
  - apps/archipel/site/src/components/molecules/PortPiers.tsx
  - apps/archipel/site/src/components/molecules/HiddenTile.tsx
  - apps/archipel/site/src/components/molecules/NumberTokenMark.tsx
---

Tokens and signs grow with the size of the board, as on the mockups, and with their text on a small screen. No text goes under 12 px, so a rate is larger than the 10 to 10.6 px of the mockups and its resource smaller.

Measured on this tree:

- `board-tiles.webp` weighs 167,666 bytes, up from 96,248.
- 845 changed core tests and 130 browser tests pass. The mutation score of the changed files is 100.
- `base`, `large`, `base-sea`, `large-sea` and `cities` were shot at 375 px, and `base`, `large` and `large-sea` at 1280 px. The page check printed nothing. All were looked at but the phone shot of `large` and the wide shot of `base`. `base-sea` was also looked at with the tile sheet blocked, and `base` with a tile lifted for the robber.
- The mist reports no animation under reduced motion.

Changes to the placing of the ports, tried on the opened boards of the tests:

- Each port is moored a second time once all have a berth. With one pass, 18 faults stayed.
- A pier that crosses another weighs 30 instead of 10. With 10, 8 faults stayed.
- The board may open at 85 % of its largest size instead of 90 %, only when a number or a port would lie under a control. Short screens need it.
- `DRIFT_WEIGHT.beyond` was measured again at 0.27 and 0.1. Both leave no fault, so it stays at 0.27.

What the next slices find:

- The merchant is smaller, 0.20 instead of 0.22, to stay clear of the larger token. Its browser check now crops a quarter of the width inside the coin instead of a fifth, because the corner of the old crop lay on the rim.
- Digits and rates use `font-display`, so slice 5 changes them with the font.
- Signs lie on the ground, under every piece, and the veil dims them.
- A hidden tile has no sand and no shoreline. `layout.shoreCentres` holds the land that is found, and slice 4 reads it for the sea.
- The `port-ship` sprite and `harbour.py` are drawn by nothing and stay for slice 12.
- The masters of the pictures are not in git. Render `tiles` again before packing.
