# ADR-2026-12-28T2123: A large text is measured on screen and shrunk to its box, by our own code

- **Status:** proposed
- **Date:** 2026-12-28
- **Deciders:** hugoleborso
- **Tags:** lessons-from-pr-622, frontend, quality

## Context

In Borsouvertures the score « 10/10 » was 101 px wide in a column of 88. It fitted when it was written. The font changed 77 minutes later, then the column. The text, its font and its column are set in three files, so any of them can break the pair in any of the nine applications. The operator asked on 28 December 2026 for a pick made from what others ship, tried and compared. He also said that some of his users have an old Safari, and the sites support 16.4 and up. The cause is in [the dantotsu](../dantotsus/the-score-wider-than-its-column.md).

## Criteria

| Criterion | Raised by | Weight | Why it matters | How it is measured |
|---|---|---|---|---|
| Does it change the app for its users | author | high | A text that fits must keep its size | Every large text of the nine walks, before and after |
| Works in an old Safari | operator | high | His users have one | The browsers each option names, and a run on an iPhone simulator |
| Holds whatever changes | author | high | The defect came from a font, then a column | Four texts on four widths, then a late font, a box that narrows alone and a text that grows |
| Nothing to write per text | author | medium | A rule to remember is forgotten | What the author of a new screen has to add |

## Decision

**`keepLargeTextInItsBox`, in `packages/shared/fitted-text/`.** Each application calls it once. It measures each text of 17 px or more against the boxes around it, and shrinks only the one that sticks out. It is the only option that holds in every case and runs in Safari 16.4.

## Consequences

- `+` A new font, a new grid or a longer text no longer breaks a large text.
- `+` The author of a screen writes the size of the design and nothing else.
- `-` About 300 lines of our own to maintain, which run on every page.
- `-` Nobody ships this on every text of a page. Shopify does it on one component and WordPress on one option of a block, so the odd cases are ours to find.
- `~` `text-fit` of CSS replaces it the day the oldest Safari supported has it.

## Alternatives considered

### Option A — measure every large text (chosen)

- **Raised by:** author
- **Summary:** One script, called by each entry point, that measures again when the page changes.
- **Strengths:**
  - Holds in every case tried, in Chromium and in Safari 26.2 on an iPhone simulator.
  - Three texts of the nine walks change size, the three that stuck out.
- **Costs:**
  - One change of the page costs about 1.2 ms on a page of 200 large texts, measured in Chromium on 28 December 2026.
  - The limits listed in the dantotsu, such as half of the size and the height.
- **Rationale:** It passes the four criteria.

### Option B — `fitty` (rejected)

- **Raised by:** author
- **Summary:** The most used library for it, 302,262 downloads a week, MIT, version 2.4.3 of 17 December 2026.
- **Strengths:** Maintained, with no code of ours to measure.
- **Costs:** One call per text, written by hand.
- **Rejection rationale:** It fails when the box narrows alone, in the run of 28 December, since it listens to the window. `textfit`, `react-textfit` and `react-fitty` had their last release in 2019, 2020 and 2021, so they fail the threshold of standard 13. `@chenglou/pretext`, 2,261,351 downloads a week, measures a text and never reads its box, so the part to write stays the same.

### Option C — `text-fit` of CSS (rejected)

- **Raised by:** author
- **Summary:** The browser fits the text to its box.
- **Strengths:** Holds in every case tried, with no script.
- **Costs:** [Chrome 150 has it](https://developer.chrome.com/blog/new-in-chrome-150), Safari and Firefox do not.
- **Rejection rationale:** It loses on the old Safari.

### Option D — do nothing more than the scale of the screen (rejected)

- **Raised by:** author
- **Summary:** Large sizes stay a share of the screen, as WordPress does.
- **Strengths:** No script.
- **Costs:** On three widths of four, one of the four texts leaves its column, by 10 to 81 px.
- **Rejection rationale:** It loses on what changes, since it never sees the column.

## Scores

|             | Option A | Option B | Option C | Option D |
|---|---|---|---|---|
| Does it change the app for its users | ✓ three texts, which stuck out | ✓ only the texts it is given | ✓ only the texts it is given | ✗ the score still leaves its column |
| Works in an old Safari | ✓ no API newer than 16.4, run on 26.2 | ✓ same APIs | ✗ in no Safari | ✓ plain CSS |
| Holds whatever changes | ✓ every case | ✗ a box that narrows alone | ✓ every case | ✗ three widths of four |
| Nothing to write per text | ✓ one call per application | ✗ one call per text | ✗ one class per text | ✓ the scale is there |

## Implementation pointers

- Spec: `docs/features/meta/lessons-from-pr-622/spec/spec.md`, behaviour 15
- Files: `packages/shared/fitted-text/fitted-text.setup.ts`, `packages/shared/fitted-text/fitted-text.core.ts`, `scripts/gates/stylesheet-contents.gate.ts`
