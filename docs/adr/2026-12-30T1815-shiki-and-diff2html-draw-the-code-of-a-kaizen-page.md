# ADR-2026-12-30T1815: Shiki and diff2html draw the code of a kaizen page

- **Status:** proposed
- **Date:** 2026-12-30
- **Deciders:** hugoleborso
- **Tags:** meta, area: tooling

## Context

A kaizen page shows real code at each point of its causal chain, and the diff of its correction and of its eradication. The operator reads it on a phone. The page drew both by hand, one colour per line, and he found it unpleasant to read. He asked why no library did it. None had been searched.

## Criteria

| Criterion | Raised by | Weight | Why it matters | How it is measured |
|---|---|---|---|---|
| Does it change the app for its users | author | high | The operator reads the code to accept or challenge a kaizen | A screenshot at 375 px |
| Uses a library over code of our own | operator | high | Drawing a diff is a solved problem | The hand-written functions left in `kaizen-page.core.ts` |
| He can comment on a line | author | high | His comments are how he answers | The line is in the page's own DOM, not in a shadow root |
| Passes the threshold of standard 13 | author | medium | It enters the lockfile of every app | `npm view`, `pnpm audit` |

| Threshold of standard 13, read on 2026-12-31 | `shiki` 4.8.2 | `diff2html` 3.8.22 |
|---|---|---|
| Name, as its documentation installs it | `shiki` | `diff2html` |
| Version age, and last release | 2026-12-22 | 2026-12-22 |
| Source and licence | public, MIT | public, MIT |
| Install script | none | none |
| High or critical vulnerability in `pnpm audit` | none | none |
| Downloads from 2026-12-23 to 12-29 | 46,238,464 | 471,206 |

## Decision

**Shiki draws the snippets and diff2html draws the diffs.** Each covers one of the two pieces, and both write plain HTML at build time, so the page carries no script of theirs.

## Consequences

- `+` A snippet has the colours of its language, in light and in dark.
- `+` A changed line marks the words that changed, which a long line of prose needs.
- `-` 50 packages enter the root lockfile, for one command.
- `-` The stylesheet of diff2html is made for a wide screen, so the page styles its classes itself and an upgrade can break them.
- `~` A diff has no syntax colours, because diff2html adds them only in a browser.

## Alternatives considered

### Option A — Shiki and diff2html (chosen)

- **Raised by:** author
- **Summary:** `shiki` 4.8.2 for the snippets, `diff2html` 3.8.22 for the diffs, both MIT.
- **Strengths:**
  - Both were run on the real diffs of a kaizen and read at 375 px.
  - Both write elements a comment can sit on.
- **Costs:**
  - Two libraries to update.
- **Rationale:** it is the only option that removes the hand-written drawing and keeps the comments.

### Option B — `@pierre/diffs` (rejected)

- **Raised by:** author
- **Summary:** one library, built on Shiki, that draws files and diffs.
- **Strengths:** one dependency, and syntax colours inside a diff.
- **Costs:** 12.8 MB unpacked.
- **Rejection rationale:** npm gives no public repository for it, a row of standard 13. It was not run. It would win if that row passed and its lines took a comment.

### Option C — do nothing (rejected)

- **Raised by:** author
- **Summary:** the page keeps one colour per line.
- **Strengths:** no dependency.
- **Costs:** the operator looks for the changed words by eye.
- **Rejection rationale:** it is what he refused.

## Scores

|             | Option A | Option B | Option C |
|---|---|---|---|
| Changes what he reads | ✓ colours and changed words | ✓ per its documentation, not run | ✗ one colour per line |
| Uses a library | ✓ `renderDiff` is one call | ✓ one library | ✗ all by hand |
| Takes a comment on a line | ✓ plain elements | ✗ not shown, its lines were not commented on | ✓ plain elements |
| Passes standard 13 | ✓ both rows checked | ✗ no repository on npm | ✓ nothing added |

## Implementation pointers

- Files: `scripts/kaizen/kaizen-page.core.ts`, `scripts/kaizen/kaizen-page.ts`
