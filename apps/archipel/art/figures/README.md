# The board's pieces and tiles

The pieces and the tiles are modelled in Blender by these scripts, and the site ships only their pictures, in `site/src/assets/`.
A piece changes here first, never by editing the pictures.

```sh
python3.13 -m venv .venv && .venv/bin/pip install bpy==5.3.1 pillow
.venv/bin/python render.py village        # or: blockers, or: harbour, or: village ship,colony
.venv/bin/python pack.py
.venv/bin/python render.py tiles          # or: tiles wood,ore
.venv/bin/python pack.py tiles
.venv/bin/python render.py tiles logo     # the large logo of the home screen
.venv/bin/python pack.py logo
```

- `village.py` holds the pieces a player owns, `blockers.py` the robber and the pirate, `harbour.py` a ship the board no longer draws, `tiles.py` the terrains, their sand, the number token, the signs and the pier of the ports and the mist of the hidden tiles, and `lib.py` the camera, the light, the wood and the player colours.
- `render.py` needs every piece rendered once into `masters/`, which git ignores, before `pack.py` can run.
- `pack.py` prints where each piece sits and how far its corners are cut. Copy the numbers that moved into `site/src/lib/board/figure-atlas.core.ts`.
- `pack.py tiles` packs the tiles alone. Copy its numbers into `site/src/lib/board/tile-atlas.core.ts`.
- `pack.py logo` writes the large logo alone. Copy its numbers into `site/src/lib/sea/logo-land.utils.ts`, which gives the sea the same island.
- The terrain, token and mist colours of `tiles.py` are those of `tokens.css`, which colours a tile until its picture is loaded.
- The player colours of `lib.py` follow `site/src/styles/tokens.css`. The dark one is lighter there on purpose, so that its pieces stay readable on the board.
- Keep the `bpy` version above. Another one draws the edges differently, so pieces that did not change move by a pixel. Raising it means rendering every piece again.
