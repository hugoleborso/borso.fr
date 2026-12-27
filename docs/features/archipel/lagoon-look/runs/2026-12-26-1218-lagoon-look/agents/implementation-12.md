---
status: done
summary: Nothing of the old look is left in the site, neither its colour names, its port ship nor the labels and icons nobody shows, and the screens look the same as before the removal.
artifacts:
  - apps/archipel/site/src/styles/tokens.css
  - apps/archipel/site/src/components/lagoon-look.test.ts
  - apps/archipel/site/src/components/atoms/SunTile.tsx
  - apps/archipel/site/src/components/atoms/SunDisc.tsx
  - apps/archipel/site/src/components/atoms/SunRound.tsx
  - apps/archipel/site/src/lib/board/figure-atlas.core.ts
  - apps/archipel/site/src/assets/figure-bodies.webp
  - apps/archipel/site/src/assets/figure-shadows.webp
  - apps/archipel/art/figures/pack.py
  - apps/archipel/VOCABULARY.md
  - apps/archipel/CREDITS.md
---

The next person who changes a colour finds one name for it. Players see no change.

Removed:

- The aliases of the old colours. Parchment is now `panel`, its edge `hairline`, gold `sun`, and the track `pale`. The panel utility is `bg-panel-face`.
- The colours of the sides and edges of the tiles, `sand-deep`, `done-edge` and the yellow raised shadow, which nothing read.
- The word brass. The marks of the board are `SunTile`, `SunDisc` and `SunRound`, with the same drawing.
- The ship of a port, its script `harbour.py` and its cells in both sheets. The sheets were packed again from the masters of slice 1, which first gave back the committed files byte for byte.
- The labels nobody shows (`app`, `home` and `pieces` of the common file, `profile.noMethod`), five icons of the registry nobody draws with one glyph and its credit, and the helpers `toneColour` and `hasCounter`. Most of these were unused before this branch.

Added: a test of `lagoon-look.test.ts` refuses a colour of `tokens.css` that nothing reads.

Measured on this tree:

- The whole core suite passes (3,709 tests), not only the changed part. 1,614 changed tests passed with coverage at 100 %, before the icons were removed. The last mutation run left no survivor (268 killed).
- 155 browser tests passed before the icons were removed. The typecheck passes. The site built and `knip` printed nothing at that same point.
- The sheets weigh 167.6 kB and 31.6 kB.
- Home and lobby were seen at 375 px wide, and a real solo game at 375 and 1280 px, with its setup spots and its build panel. The robber's lit tiles, a cities game and a sea game were not opened by hand.
- The greps of gate 6 print nothing for the first two, and the two files the plan allows for the third.

Kept on purpose:

- `LitSea` stays, though the plan lists it as absorbed by the canvas. It marks the sea tile chosen for the pirate, which the canvas does not draw.
- `cloak-dagger` stays, because it is the published name of an icon. Gate 6 of the plan matched it through `oak-`, so its expression now asks for a whole word.

No e2e test was run, because this slice changes nothing under `api/` or `domain/`.
