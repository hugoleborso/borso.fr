# ADR-2026-12-20T1801: talos renders a learning's diff with react-diff-view

- **Status:** proposed
- **Date:** 2026-12-20
- **Deciders:** Hugo
- **Tags:** learnings, frontend

## Context

The « Apprentissages » sheet of talos shows the diff of the fix Talos drew from a friction ([spec](../features/talos/learnings/spec/spec.md), S2.3). The first version printed the diff as raw text in a `<pre>`, where a removed line and an added line look alike and long lines run past a 375 px screen. On 2026-12-20 the operator asked: « Si tu veux afficher une diff affiche la avec une lib ». No diff or highlighting library was installed in the repository (measured with `grep` over every `package.json`). The diff arrives as unified diff text, often without its `diff --git` line.

## Criteria

| Criterion | Raised by | Weight | Why it matters | How it is measured |
|---|---|---|---|---|
| Does it change the app for its users | operator | high | The owner tells added from removed lines at a glance on a phone | The sheet at 375 px colours each line and wraps it |
| Rendered with a library, not by hand | operator | high | His request, word for word | The component imports a maintained package |
| React components, no injected HTML | author | medium | `dangerouslySetInnerHTML` on text an agent writes is an injection path | The library's API returns elements |
| Weight of what it pulls in | author | low | The PWA is loaded on a phone | Its runtime dependencies on npm |

## Decision

**react-diff-view 3.3.3.** It parses unified diff text and renders it as React elements, styled through CSS variables the app maps to its own tokens. The other mature option builds an HTML string.

## Consequences

- `+` Each removed and added line has its own background, from `danger-soft` and `success-soft`, and long lines wrap.
- `+` A text the parser refuses falls back to the raw `<pre>`, so a malformed diff still shows (`learning-diff.core.ts`).
- `-` A new dependency with its own runtime dependencies, `lodash` among them (`pnpm view react-diff-view dependencies`).
- `-` The parser needs a `diff --git` line to keep file names; `parseLearningDiff` adds it when Talos leaves it out.
- `~` Its stylesheet is global, imported once in `main.tsx`, and themed with Tailwind custom-property utilities on the component.

## Alternatives considered

### Option A — react-diff-view (chosen)

- **Raised by:** author
- **Summary:** React components (`Diff`, `Hunk`) over `parseDiff`, MIT, version 3.3.3, last published 2026-03-30 (`pnpm view`).
- **Strengths:**
  - Renders elements, no injected HTML.
  - Themeable through CSS variables.
- **Costs:**
  - Six runtime dependencies, `lodash` the largest.
- **Rationale:** It meets both operator rows and the injection row.

### Option B — diff2html (rejected)

- **Raised by:** author
- **Summary:** The most used diff renderer, MIT, version 3.8.17.
- **Strengths:** Mature, side-by-side and line-by-line views.
- **Costs:** It returns an HTML string, which React can only insert with `dangerouslySetInnerHTML`.
- **Rejection rationale:** Loses on the injection row; heavier weights on it would not flip the result.

### Option C — @git-diff-view/react (rejected)

- **Raised by:** author
- **Summary:** React diff view with syntax highlighting, MIT, version 0.1.8.
- **Strengths:** Highlights code by language.
- **Costs:** Still at 0.x, and pulls `highlight.js` and `lowlight`.
- **Rejection rationale:** Loses on weight, and the sheet does not need language highlighting.

### Option D — do nothing (rejected)

- **Raised by:** author
- **Summary:** Keep the raw `<pre>`.
- **Strengths:** No dependency.
- **Costs:** Added and removed lines look alike, and long lines overflow.
- **Rejection rationale:** Loses on both operator rows.

## Scores

|             | Option A | Option B | Option C | Option D |
|---|---|---|---|---|
| Changes the app for its users | ✓ coloured, wrapped lines | ✓ coloured lines | ✓ coloured, highlighted lines | ✗ raw text |
| Rendered with a library | ✓ | ✓ | ✓ | ✗ |
| No injected HTML | ✓ React elements | ✗ HTML string | ✓ React elements | ✓ |
| Weight | ✓ six small dependencies | ✓ two dependencies | ✗ highlight.js and lowlight | ✓ none |
