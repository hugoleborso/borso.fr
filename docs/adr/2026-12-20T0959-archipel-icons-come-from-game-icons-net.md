# ADR-2026-12-20T0959: Archipel takes its game icons from game-icons.net, its interface icons from Lucide and its display font from Modern Antiqua, and composes pieces, tiles and ports as geometry

- **Status:** accepted
- **Date:** 2026-12-20
- **Deciders:** hugoleborso
- **Tags:** archipel-core-game, site, design, dependencies

## Context

The operator set two rules for Archipel's screens: no words in the game interface except player names and log entries, and no hand-drawn icons (spec Q.O.D., 2026-12-19). Every resource, card, action and state on the game screen is therefore an icon, and those icons must come from an existing set. He picked the "Table" direction on 2026-12-20, a board game on an oak table with parchment panels and Bree Serif as the display font, then replaced that font by Modern Antiqua on 2026-12-22, after refusing fonts too childish or too bold (`docs/features/archipel/core-game/spec/spec.md`). Archipel is an original game of its genre and must not reuse the published game's art (`docs/features/archipel/core-game/spec/research.md`). Any third-party asset carries a licence the app must honour, and a new dependency needs an ADR (CLAUDE.md). The question is where the icons, the font and the board graphics come from.

## Criteria

| Criterion | Raised by | Weight | Why it matters | How it is measured |
|---|---|---|---|---|
| Does it change the app for its users | operator | high | A player reads every resource, card and action from an icon, with no word beside it | `/visual-validation` at 375 x 667 finds no word in the game interface except names and log entries |
| Never hand-drawn | operator | high | The operator's rule (spec Q.O.D., 2026-12-19 and 2026-12-20) | No SVG path in `apps/archipel/site/` drawn for the app, except composed geometry for pieces, tiles and ports |
| Coverage of the game's vocabulary | author | high | Two expansions add commodities, improvement tracks, defenders, an event die and progress cards, each needing a distinct icon | Icons found for each named game concept, counted when the registry is built |
| A licence the app can honour | author | medium | The app is public at `archipel.borso.fr` | Licence read from the package metadata, and the credit it asks for shipped in the app |

## Decision

**Game icons from game-icons.net through the npm package `@iconify-json/game-icons`, interface icons from `lucide-react`, the display font Modern Antiqua through `@fontsource/modern-antiqua`, and pieces, tiles and ports as composed geometry.** `npm view` reports `@iconify-json/game-icons` 1.2.4 under `CC-BY-3.0` and `@fontsource/modern-antiqua` 5.3.1 under `OFL-1.1` (read 2026-12-20 and 2026-12-22). `lucide-react` is already in the repository catalogue at 1.87.0 (`pnpm-workspace.yaml`) and used by skull-king and talos. The app shows a credit line naming game-icons.net and CC BY 3.0, and `apps/archipel/CREDITS.md` names the icon authors, as `apps/skull-king/CREDITS.md` already does for one game-icons.net icon. Settlements, cities, roads, ships, tiles and port coins are SVG shapes built from geometry, coloured per player. This option alone meets the no-hand-drawing rule while covering the game's vocabulary.

## Consequences

- `+` The game screen has an icon for each resource, card and action without drawing any, which honours both of the operator's rules.
- `+` Interface icons reuse a library already in the catalogue, so they add no dependency.
- `+` Pieces drawn as geometry scale crisply at any size and take the player's colour from one token, which the colour-only rule needs.
- `-` CC BY 3.0 requires credit. The credits screen and `CREDITS.md` must stay current with every icon added, and a missing credit is a licence breach no gate catches today.
- `-` The whole icon set is 6,465,863 bytes unpacked (`npm view @iconify-json/game-icons dist.unpackedSize`, read 2026-12-20). The icon registry must take only the icons it names, or the bundle carries the set. How it extracts them is an implementation choice, checked by the built bundle size.
- `-` The icons come from many authors in one style that Archipel does not control. A concept with no fitting icon in the set must be shown another way, never drawn.
- `~` Two new dependencies, `@iconify-json/game-icons` and `@fontsource/modern-antiqua`, join the lockfile, added once by the site slice.

## Alternatives considered

### Option A. game-icons.net, Lucide, Modern Antiqua and composed geometry (chosen)

- **Raised by:** operator
- **Summary:** as in *Decision*. The spec's Q.O.D. row "Where do icons and illustrations come from?" records it as the operator's decision on 2026-12-19 and 2026-12-20.
- **Strengths:**
  - A large existing set of game-themed icons, with a precedent in skull-king.
  - No drawing, which the operator's rule requires.
- **Costs:**
  - A credit line and an author list kept current.
  - One package of 6.4 MB unpacked, read at build time.
- **Rationale:** the only option that is both not hand-drawn and broad enough for two expansions.

### Option B. Draw the icons for the app (rejected)

- **Raised by:** author
- **Summary:** a coherent custom set drawn for Archipel, matching the "Table" direction exactly.
- **Strengths:**
  - One style, exactly the concepts the game needs, no licence to honour.
- **Costs:**
  - Every icon is drawn and redrawn by hand or by an agent, for every expansion.
- **Rejection rationale:** it loses on "never hand-drawn". The operator ruled it out: "Never hand-drawn" (spec Q.O.D., 2026-12-19).

### Option C. Kenney's Hexagon Pack (rejected)

- **Raised by:** author
- **Summary:** a ready-made pack of hex tiles and pieces, tried during the mockup rounds and then removed. The mockup session logged a 403 from kenney.nl when it tried to download the pack (`docs/kaizen/claude/festive-knuth-c5cowa.md`, 2026-12-19).
- **Strengths:**
  - Ready tile art, so the board needs no drawing.
- **Costs:**
  - A terrain art style the "Table" direction does not use.
  - It covers tiles and pieces, not cards, actions or expansion concepts.
- **Rejection rationale:** it loses on coverage, and the operator decided "No terrain art pack is used" (spec Q.O.D., 2026-12-19 and 2026-12-20).

### Option D. Noto or Fluent emoji (rejected)

- **Raised by:** author
- **Summary:** colour emoji sets as game icons. They appear only in rejected mockup options.
- **Strengths:**
  - Instantly familiar shapes.
- **Costs:**
  - Their style clashes with the painted-wood and parchment direction the operator picked.
  - Their licences were not read in this session (unknown).
- **Rejection rationale:** it loses on the users criterion under the chosen direction, where the board must read as a quiet table and the pieces must stand out.

### Option E. Words instead of icons (rejected)

- **Raised by:** author
- **Summary:** the do-nothing option. Translated labels name resources, cards and actions, as most of the repository's apps do, so no icon set is needed.
- **Strengths:**
  - No new dependency and no licence.
  - The i18n setup already exists.
- **Costs:**
  - Labels in two languages crowd a 375 px game screen that must not scroll.
- **Rejection rationale:** it loses on the users criterion. The operator decided "No words in the game interface except player names and log entries" (spec Q.O.D. "Text in the game interface", 2026-12-19).

## Scores

|             | Option A | Option B | Option C | Option D | Option E |
|---|---|---|---|---|---|
| Does it change the app for its users | ✓ every concept is an icon | ✓ every concept is an icon | ✗ tiles only | ✗ clashes with the direction | ✗ words on the game screen |
| Never hand-drawn | ✓ existing sets and geometry | ✗ drawn for the app | ✓ existing pack | ✓ existing set | ✓ nothing drawn |
| Coverage of the game's vocabulary | ✓ broad game-themed set | ✓ drawn to need | ✗ tiles and pieces only | ✗ few game concepts (inferred) | ✓ any word |
| A licence the app can honour | ✓ CC BY 3.0 with credit, OFL font | ✓ none needed | ✗ not read, download refused | ✗ not read | ✓ none needed |

## Implementation pointers

- Spec: `docs/features/archipel/core-game/spec/spec.md` (Q.O.D. "Where do icons and illustrations come from?", "Text in the game interface", "Visual direction")
- Plan: `docs/features/archipel/core-game/plan/plan.md` (rows "Q.O.D. icons" and "Q.O.D. visual direction", slice U1 icon registry and fonts, pattern coherence pass on dependencies)
- Commit: stamped by `/after-task-kaizen` on merge
- Files: `apps/archipel/site/src/components/atoms/GameIcon.tsx`, `apps/archipel/site/src/components/atoms/{Settlement,City,Road,Ship,Tile,PortCoin}.tsx`, `apps/archipel/CREDITS.md`, `apps/skull-king/CREDITS.md` (precedent), `pnpm-workspace.yaml` (`lucide-react`)
- Related ADRs: ADR-2026-12-23T1815 (replaces the display font, the rest stands)
