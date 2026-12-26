# ADR-2026-12-23T1815: Archipel draws its buttons round and pill-shaped with a brass rim, its titles in Fraunces and its text in Figtree

- **Status:** superseded by ADR-2026-12-26T1212
- **Date:** 2026-12-23
- **Deciders:** hugoleborso
- **Tags:** archipel-screens-fit, site, design, dependencies

## Context

The operator judged three things ugly on Archipel's screens: the square buttons, the font and the Google button. The buttons had a radius of 6 px and a brown edge. Every text, down to 12 px, was in Modern Antiqua, a display font with one weight, so a button, a title and a caption differed by size alone. The Google button was black and rectangular under a parchment page. The world of the app stays: an oak table, a painted sea, parchment, wood and brass. The board and its pieces do not change. Any new font is a dependency with a licence to honour, and `packages/shared` draws the Google button for Last Loop Lépin too, which must not change.

## Criteria

| Criterion | Raised by | Weight | Why it matters | How it is measured |
|---|---|---|---|---|
| Does it change the app for its users | operator | high | The square buttons, the font and the Google button are what he asked to change | The same screens captured before and after at 375 x 667 and 1280 x 720 |
| Readable text | author | high | Clocks, counts and captions are read at 12 to 15 px in the middle of a game | A text font with several weights and figures of one width, and 4.5 to 1 on every button label |
| One family with the Google button | operator | high | Google allows a rectangle or a pill, 40 px high at most, in white or black | The passkey button and Google's share one shape, height, width and centre |
| The world of the app stays | operator | medium | Oak, parchment, wood and brass were his decision on 2026-12-20 | The palette keeps its tokens, and the board does not change |

## Decision

**Direction C, « Cerclés de laiton ».** Ivory buttons, round for an icon and pill-shaped for a label, inside a brass rim. A chosen option is filled with brass. The main action is green and a destructive one is red, in the same rim. Titles, codes, points and number tokens are in Fraunces 600, and every other text is in Figtree 400, 500 and 600. Google's button is its white pill, in the language of the app. It wins because it is the only direction whose shape is the one Google draws, so the sign-in buttons read as one family.

It replaces the display font chosen by ADR-2026-12-20T0959. The icons, the interface icons and the composed geometry of that record stand.

## Consequences

- `+` A button is recognised by its rim, and a choice by its fill, on every screen.
- `+` Figtree's figures share one width, so a clock or a column of counts no longer moves.
- `+` The faces are four utilities in `site/src/styles/tokens.css`. A new tone is one utility, and `raised-button.variants.test.ts` measures its contrast.
- `-` Two font packages replace one. The latin files a page can load are 18,096 bytes for Fraunces 600 and 34,360 bytes for the three weights of Figtree (file sizes read 2026-12-23). The extended latin files load only when a letter needs them.
- `-` Fraunces has no figures of one width (187 and 247 units measured), so no clock and no column may use the title font.
- `-` Google documents no language for its script. The `hl` parameter was tried on 2026-12-23 and works. Without it, the button first shows the language of the browser. Google can drop it without notice, and the button then falls back to that.
- `~` A change of language in the session loads Google's script again and initialises the client again.

## Alternatives considered

### Option A. « Jetons de bois », wooden tokens (rejected)

- **Raised by:** author
- **Summary:** brown wooden buttons with cream labels, titles in Alegreya, text in Source Sans 3, and Google's black pill.
- **Strengths:**
  - The closest to the oak table.
- **Costs:**
  - Dark buttons on parchment weigh as much as the main green one.
  - A disabled wooden button looks like an enabled ivory one.
- **Rejection rationale:** it loses on the family with the Google button, which stays a black block among brown ones.

### Option B. « Galets », pebbles (rejected)

- **Raised by:** author
- **Summary:** soft rounded rectangles without a rim, titles in Philosopher, text in Mukta, and Google's white pill.
- **Strengths:**
  - The lightest drawing, with no rim to draw.
- **Costs:**
  - A radius of 16 to 18 px beside Google's full pill.
  - No brass, so nothing ties the buttons to the board.
- **Rejection rationale:** it loses on the world of the app and on the shape shared with Google.

### Option C. « Cerclés de laiton », brass rims (chosen)

- **Raised by:** author
- **Summary:** as in *Decision*.
- **Strengths:**
  - Google's white pill and the ivory pill share their shape.
  - Brass already rims the board's coins and round marks.
- **Costs:**
  - A rim, a face and a lift on each button, so more drawing per button than the two others.
- **Rationale:** the only option that passes the four criteria.

### Option D. Do nothing (rejected)

- **Raised by:** author
- **Summary:** square buttons, Modern Antiqua everywhere, and Google's black rectangle.
- **Strengths:**
  - No new dependency.
- **Costs:**
  - The three things the operator called ugly stay.
- **Rejection rationale:** it loses on the users criterion.

## Scores

|             | Option A | Option B | Option C | Option D |
|---|---|---|---|---|
| Does it change the app for its users | ✓ all three change | ✓ all three change | ✓ all three change | ✗ nothing changes |
| Readable text | ✓ Source Sans 3 has figures of one width | ✓ Mukta has figures of one width | ✓ Figtree has figures of one width | ✗ one weight, a display font at 12 px |
| One family with the Google button | ✗ black among brown | ✗ 16 px beside a full pill | ✓ two pale pills | ✗ a black rectangle |
| The world of the app stays | ✓ wood | ✗ neither wood nor brass | ✓ brass and ivory | ✓ unchanged |

## Implementation pointers

- Spec: `docs/features/archipel/screens-fit/spec/spec.md` (behaviour 14 and its product choice)
- Plan: none, the behaviours of the spec stand in for it
- Commit: stamped by `/after-task-kaizen` on merge
- Files: `apps/archipel/site/src/styles/tokens.css`, `apps/archipel/site/src/components/atoms/raised-button.variants.ts`, `apps/archipel/site/src/components/atoms/table-button.variants.ts`, `apps/archipel/site/src/components/atoms/ColourBead.tsx`, `packages/shared/account-handling/browser/google-identity.adapter.ts`, `packages/shared/account-handling/browser/google-script.core.ts`, `apps/archipel/CREDITS.md`
- Related ADRs: ADR-2026-12-20T0959 (its display font is replaced, the rest stands)
