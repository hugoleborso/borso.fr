# ADR-2026-12-26T1212: Archipel takes the lagoon of its icon, white round panels, and Paytone One, Figtree and Oxanium

- **Status:** proposed
- **Date:** 2026-12-26
- **Deciders:** hugoleborso
- **Tags:** archipel-lagoon-look, site, design, dependencies
- **Supersedes:** ADR-2026-12-23T1815

## Context

The operator played on his phone and judged the blocks of the app ugly: their corner radii, the oak and parchment background, the buttons. He asked for a discovery and for several directions drawn as mock-ups. The board is in relief, so a flat system clashes with it. Every font is a dependency with a licence to honour, and the clock runs every second, so its digits must share one width.

## Criteria

| Criterion | Raised by | Weight | Why it matters | How it is measured |
|---|---|---|---|---|
| Does it change the app for its users | operator | high | He called the present blocks ugly | The same screens before and after, at 375 and 1280 px |
| It goes with a board in relief | operator | high | He refused three directions because the board is in 3D and they did not suit it | Mock-ups with the rendered board in place |
| Digits are beautiful and whole | operator | high | He called the number tokens ugly and cropped | Digits compared on the board in ten fonts |
| A running clock does not shake | author | medium | Paytone One's digits are 444 to 679 thousandths wide (measured 2026-12-26) | Widths read from the font file |

## Decision

**Lagoon.** The sea of the app icon is the background of every screen, panels are white and very round, one yellow marks the main action and red marks a destructive one. Titles, buttons and digits are in Paytone One, clocks in Oxanium, and every other text in Figtree. It wins because the operator chose it on mock-ups, one choice at a time.

## Consequences

- `+` The home screen, the icon and the board show the same island in the same sea.
- `+` One yellow button per screen says what to do next.
- `-` Two font packages replace Fraunces. The latin files are 22,184 bytes for Paytone One and 8,348 bytes for Oxanium 800 (read 2026-12-26), against 18,096 for Fraunces.
- `-` Paytone One has one weight and digits of several widths, so a column of counts is aligned on its right edge and no clock may use it.
- `-` The brass rim, the oak and the parchment go, with the tests that hold them.
- `~` `apps/archipel/CREDITS.md` names both new fonts under the SIL Open Font License 1.1.

## Alternatives considered

### Option A. Lagoon (chosen)

- **Raised by:** author
- **Summary:** as in *Decision*.
- **Strengths:**
  - The board in relief sits in a sea of the same light.
- **Costs:**
  - Every surface of the app is drawn again.
- **Rationale:** the only direction the operator kept.

### Option B. Sea chart (rejected)

- **Raised by:** author
- **Summary:** pale paper, navy lines, Literata and Hanken Grotesk.
- **Strengths:** the calmest screens, and the most readable at arm's length.
- **Costs:** lines and flat paper beside a board in relief.
- **Rejection rationale:** it loses on the board in relief.

### Option C. Poster (rejected)

- **Raised by:** author
- **Summary:** flat cut-out shapes on a peach ground, Barlow Condensed.
- **Strengths:** the strongest identity from afar.
- **Costs:** the board needs its own faceted scenery.
- **Rejection rationale:** it loses on the board in relief.

### Option D. Do nothing (rejected)

- **Raised by:** author
- **Summary:** oak, parchment and brass rims stay.
- **Strengths:** no work, no new dependency.
- **Costs:** the look the operator called ugly stays.
- **Rejection rationale:** it loses on the users criterion.

## Scores

|             | Option A | Option B | Option C | Option D |
|---|---|---|---|---|
| Does it change the app for its users | ✓ every screen | ✓ every screen | ✓ every screen | ✗ nothing |
| It goes with a board in relief | ✓ same light, same sea | ✗ flat lines | ✗ flat shapes | ✗ brass and oak around a sea |
| Digits are beautiful and whole | ✓ Paytone One, chosen among ten | ✗ never compared on the board | ✗ never compared on the board | ✗ cropped in Safari |
| A running clock does not shake | ✓ Oxanium's digits share one width | ✓ Hanken Grotesk has tabular figures | ✓ Barlow has tabular figures | ✓ Figtree has tabular figures |

## Implementation pointers

- Spec: `docs/features/archipel/lagoon-look/spec/spec.md`
- Plan: `docs/features/archipel/lagoon-look/plan/plan.md`
- Commit: stamped by `/after-task-kaizen` on merge
- Files: `apps/archipel/site/src/styles/tokens.css`, `apps/archipel/site/src/components/atoms/raised-button.variants.ts`, `apps/archipel/site/src/components/atoms/table-button.variants.ts`, `apps/archipel/CREDITS.md`
- Related ADRs: ADR-2026-12-23T1815 (superseded), ADR-2026-12-20T0959 (its icons stand)
