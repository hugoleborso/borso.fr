# ADR-2026-12-26T1213: Archipel draws its sea live in one WebGL shader of its own

- **Status:** proposed
- **Date:** 2026-12-26
- **Deciders:** hugoleborso
- **Tags:** archipel-lagoon-look, site, rendering

## Context

The operator wants waves in relief that move slowly and never jerk. The first mock-up was a looped picture of 80 images over ten seconds, 1.5 MB for one phone size (file read 2026-12-26), and he asked whether it would stay that jerky. The sea follows the shore of the island, and every game draws another island, in four sizes of board. The board can be zoomed and moved. A phone must not run hot over a whole game.

## Criteria

| Criterion | Raised by | Weight | Why it matters | How it is measured |
|---|---|---|---|---|
| Does it change the app for its users | operator | high | « Si les vagues peuvent bouger lentement on a tout gagné » | The sea seen moving on the board |
| The movement is smooth | operator | high | He called the looped picture jerky | Images per second, and no visible loop |
| It follows the shore of any island | author | high | The board is drawn at random, and the sea game has several islands | The same code on the four boards |
| It weighs little on a phone | author | medium | A game is played on mobile data and on battery | Compressed bytes, and pixels computed per second |

## Decision

**One fragment shader of our own.** When a board appears, the page computes a small map at a quarter of its size, with the distance to the shore and four smooth noises, and hands it to the graphics chip. One shader then draws the relief, the light and the foam for each moment. It draws 30 images per second at most, and one more whenever the board moves, so the foam never leaves the shore. It draws 1.5 pixels per point at most, stops when the page is hidden, and draws one still image when the device asks for reduced motion. Without WebGL2, or after the context is lost, the sea is a plain CSS gradient. It wins because it is the only option that is smooth on every island.

## Consequences

- `+` The prototype is 2,714 bytes minified and compressed, map and shader included (measured 2026-12-26).
- `+` One code draws the sea of the home screen and of the four boards.
- `-` We own about a hundred lines of WebGL, with the loss of its context to handle.
- `-` Its cost on a battery is unknown. No phone was measured. Software rendering takes 56 ms for one image of 390 x 640 points at 2 pixels per point in the sandbox, which says nothing of a phone.
- `-` Unit tests hold the map, not the shader. The visual validation holds the picture.
- `~` The canvas is decorative and hidden from assistive tools.

## Alternatives considered

### Option A. A shader of our own (chosen)

- **Raised by:** author
- **Summary:** as in *Decision*. The prototype is `docs/features/archipel/lagoon-look/spec/prototypes/sea.html`.
- **Strengths:**
  - Smooth, endless, and fitted to each shore.
- **Costs:**
  - WebGL set-up written by hand.
- **Rationale:** the set-up it owns is one program, one triangle and two textures.

### Option B. The same shader through a library (rejected)

- **Raised by:** author
- **Summary:** OGL 1.0.11, TWGL 7.0.6 or three.js 0.188.0 around the same shader.
- **Strengths:** shorter set-up code.
- **Costs:** 13,886, 16,580 and 135,189 bytes compressed for the parts the sea needs (bundled 2026-12-26).
- **Rejection rationale:** it loses on weight, from five to fifty times the whole prototype. OGL's renderer still carries a TODO for the loss of the context, so the hard part stays ours.

### Option C. A looped picture or video (rejected)

- **Raised by:** author
- **Summary:** the sea rendered ahead and played in a loop.
- **Strengths:** no code on the graphics chip.
- **Costs:** 1.5 MB for one island at one size.
- **Rejection rationale:** it loses on smoothness and cannot follow a random island.

### Option D. Do nothing, a still sea (rejected)

- **Raised by:** author
- **Summary:** the shore drawn once in SVG, as today.
- **Strengths:** no cost on the battery.
- **Costs:** the waves the operator asked for do not exist.
- **Rejection rationale:** it loses on the users criterion. It remains what a device with reduced motion sees.

## Scores

|             | Option A | Option B | Option C | Option D |
|---|---|---|---|---|
| Does it change the app for its users | ✓ waves move | ✓ waves move | ✓ waves move | ✗ still |
| The movement is smooth | ✓ 30 computed images per second | ✓ the same | ✗ 8 images per second | ✗ none |
| It follows the shore of any island | ✓ map computed per board | ✓ the same | ✗ one picture per island | ✓ drawn per board |
| It weighs little on a phone | ✓ 2.7 kB | ✗ 14 to 135 kB | ✗ 1.5 MB | ✓ nothing |

## Implementation pointers

- Spec: `docs/features/archipel/lagoon-look/spec/spec.md` (behaviour 9)
- Plan: `docs/features/archipel/lagoon-look/plan/plan.md`
- Commit: stamped by `/after-task-kaizen` on merge
- Files: `docs/features/archipel/lagoon-look/spec/prototypes/sea.html`
- Related ADRs: ADR-2026-12-26T1212, ADR-2026-12-26T1214
