# ADR-2026-12-23T1340: mois-des-darons is set in Anton and Archivo, self-hosted

- **Status:** accepted
- **Date:** 2026-12-23
- **Deciders:** Hugo Borsoni
- **Tags:** mois-des-darons, fonts, dependency

## Context

On 2026-12-23 the operator chose the softened flyer among the drawn directions of the [spec](../features/mois-des-darons/competition/spec/spec.md), *Visual direction*. Its signature is a very large condensed number, such as a member's 131 points at 136 px beside a 124 px starburst on a 375 px screen. The app was loading no font file, and its earlier tokens named two families it never shipped. A font package is a new dependency, which needs a record here. Fonts are self-hosted through Fontsource, as in the other apps, because a font host would see the address of every member.

Sizes are the `latin` WOFF2 files of the 5.3.1 packages, measured with `npm pack` on 2026-12-23. The `latin` files hold every accent French uses.

## Criteria

| Criterion | Raised by | Weight | Why it matters | How it is measured |
|---|---|---|---|---|
| Does it change the app for its users | operator | high | The operator chose the look on the drawn screens and refused the first build as ugly | The screens rendered at 375 by 812 px beside the mockup |
| A three-digit score at 136 px fits beside the starburst at 375 px | author | high | It is the signature of the look | Width of "131" in the render |
| Bytes on the first load | author | medium | The friends open the app on their phones | `latin` WOFF2 sizes |

## Decision

**Anton for titles and numbers, Archivo for everything else, from `@fontsource/anton` and `@fontsource-variable/archivo`.** They are the faces of the mockup the operator chose, for 53,540 bytes in two files.

## Consequences

- `+` The app draws the screens the operator chose, with one file for all the weights of Archivo.
- `+` Same licence (OFL-1.1) and same hosting as the fonts of the other apps.
- `-` 53,540 bytes on the first visit, and a swap from the fallback face while they load.
- `-` Anton has one weight, so a title is never made bolder, only larger or in another colour.
- `~` Neither package holds runtime code.

## Alternatives considered

### Option A — Anton and Archivo (chosen)

- **Raised by:** operator, by choosing the mockup drawn with them
- **Summary:** Two self-hosted families, one for display and one for text.
- **Strengths:**
  - The same faces as the chosen screens.
  - Condensed enough for a three-digit score at 136 px.
- **Costs:**
  - 53,540 bytes.
- **Rationale:** The only option that draws what was chosen.

### Option B — Archivo alone, with its width axis (rejected)

- **Raised by:** author
- **Summary:** One family, condensed to 62% through its `wdth` axis for the titles.
- **Strengths:** One package instead of two.
- **Costs:** 90,104 bytes, because the file with the width axis is larger than both files of option A.
- **Rejection rationale:** It loses on fidelity and on bytes.

### Option C — do nothing (rejected)

- **Raised by:** author
- **Summary:** The font of the phone, with `Impact` for the numbers where it exists.
- **Strengths:** No byte and no dependency.
- **Costs:** Android ships no condensed display face, so the score would be drawn wide there and the screens would differ between phones.
- **Rejection rationale:** It loses on both criteria weighted high.

## Scores

|             | Option A | Option B | Option C |
|---|---|---|---|
| Does it change the app for its users | ✓ the chosen screens | ✗ another face in every title | ✗ a different face on each phone |
| A three-digit score fits | ✓ about 153 px wide in the mockup | ✓ condensed by its axis | ✗ not on Android |
| Bytes on the first load | ✓ 53,540 | ✗ 90,104 | ✓ 0 |

## Implementation pointers

- Spec: [`spec.md`](../features/mois-des-darons/competition/spec/spec.md), *Visual direction*
- Plan: [`plan.md`](../features/mois-des-darons/competition/plan/plan.md), slice 11
- Files: `apps/mois-des-darons/site/src/main.tsx` (the imports), `apps/mois-des-darons/site/src/styles/tokens.css` (`--font-display`, `--font-sans`)
