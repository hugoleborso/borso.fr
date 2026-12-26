# ADR-2026-12-26T1214: Archipel's tiles, tokens and ports are pictures rendered by the same Blender scripts as its pieces

- **Status:** proposed
- **Date:** 2026-12-26
- **Deciders:** hugoleborso
- **Tags:** archipel-lagoon-look, site, rendering, art

## Context

The operator wants the board in relief, seen from 22 degrees, with the trees, sheep, bricks, sheaves and mountains he chose on mock-ups. Those mock-ups were rendered in Blender. Today only the pieces are such pictures. The tiles, tokens and ports are SVG shapes, and he called the tokens and the ports ugly. A board is drawn at random, so no picture of a whole board can ship. A number changes with the tile, so digits stay real text.

## Criteria

| Criterion | Raised by | Weight | Why it matters | How it is measured |
|---|---|---|---|---|
| Does it change the app for its users | operator | high | He chose the rendered board, scenery at 85 % | The app's board beside the mock-up |
| Tiles and pieces share one light and one camera | author | high | Two sources of relief on one board look pasted | The same script sets both |
| It weighs little | author | medium | The board opens on mobile data | Bytes of the pictures |

## Decision

**Pictures of each part.** `apps/archipel/art/figures/` renders every terrain, the sand under it, the token, the port sign, its piers, the mist and the large A of the home screen, with the camera and the light of the pieces, now at 22 degrees. The site lays them out from the board of the game and writes the digits and the port rates as text above. It wins because it is the only way to give the operator the board he chose.

## Consequences

- `+` The tiles, the pieces and the home screen's island have one light and one style.
- `+` A new terrain is one function in the scripts.
- `-` Changing a tile needs Blender and a new render, never an edit of the picture.
- `-` The pieces are rendered again at 22 degrees, so every offset of the atlas moves.
- `-` The weight of the new pictures is unknown until they are packed. The whole base board of the mock-up is 130,200 bytes at 2.2 pixels per point (read 2026-12-26).
- `~` The site waits for the pictures as it already does for the pieces.

## Alternatives considered

### Option A. Pictures of each part (chosen)

- **Raised by:** author
- **Summary:** as in *Decision*. The script of the mock-up is `docs/features/archipel/lagoon-look/spec/prototypes/board.py`.
- **Strengths:**
  - Same pipeline as the pieces, already in the repository.
- **Costs:**
  - A render for each change.
- **Rationale:** it passes the three criteria.

### Option B. A 3D engine in the page (rejected)

- **Raised by:** author
- **Summary:** three.js draws the models live.
- **Strengths:** a camera that can turn.
- **Costs:** 135,189 bytes compressed for three.js alone, plus the models and the light to tune again.
- **Rejection rationale:** it loses on weight, for a camera nobody asked to turn.

### Option C. SVG shapes, improved (rejected)

- **Raised by:** author
- **Summary:** the present tiles with better gradients.
- **Strengths:** no picture to load.
- **Costs:** flat scenery beside rendered pieces.
- **Rejection rationale:** it loses on one light and one camera.

### Option D. Do nothing (rejected)

- **Raised by:** author
- **Summary:** the board stays at 38 degrees with its present tiles.
- **Strengths:** no work.
- **Costs:** the tokens and ports the operator called ugly stay.
- **Rejection rationale:** it loses on the users criterion.

## Scores

|             | Option A | Option B | Option C | Option D |
|---|---|---|---|---|
| Does it change the app for its users | ✓ the board he chose | ✓ close to it | ✗ not the board he chose | ✗ nothing |
| Tiles and pieces share one light and one camera | ✓ one script | ✓ one scene | ✗ two sources | ✗ two sources |
| It weighs little | ✓ pictures only | ✗ an engine and models | ✓ no picture | ✓ no picture |

## Implementation pointers

- Spec: `docs/features/archipel/lagoon-look/spec/spec.md` (behaviours 2 and 5 to 9)
- Plan: `docs/features/archipel/lagoon-look/plan/plan.md`
- Commit: stamped by `/after-task-kaizen` on merge
- Files: `apps/archipel/art/figures/lib.py`, `apps/archipel/art/figures/pack.py`, `apps/archipel/site/src/lib/board/figure-atlas.core.ts`
- Related ADRs: ADR-2026-12-26T1212, ADR-2026-12-26T1213
