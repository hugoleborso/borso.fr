# ADR-2026-12-24T0108: Scrolling is a marked property of a component, tested in a real browser

- **Status:** proposed
- **Date:** 2026-12-24
- **Deciders:** hugoleborso
- **Tags:** scrollable-components, front end, testing

## Context

No screen of any application may scroll, except through one list of the same elements or a text opened on purpose. The rule is held by a lint rule on class names, which 42 written exceptions get around and which cannot see a page that is only too tall, and by a measure that reminds an agent after a screenshot. Neither runs on an assembled screen in CI. Unit tests run in jsdom, which computes no layout. On Pragma as it was before pull request 558, 7 screens of 22 overflowed at 375 by 667, measured on 2026-12-24. The operator does not want to state the rule again.

## Criteria

| Criterion | Raised by | Weight | Why it matters | How it is measured |
|---|---|---|---|---|
| Does it change the app for its users | operator | high | A screen that scrolls hides an action | The walk of every screen in a real browser |
| One test that holds for every screen | operator | high | The rule is stated once and new screens inherit it | A new route without a test fails |
| Works with the design systems as they are | operator | high | Each application keeps its look and its freedom | The exceptions of today that the marks cannot express |
| Speeds up the next site | operator | medium | The next site starts from known pieces | The pieces under the same name and props in every application |

## Decision

**Mark the components that scroll, and test the mark.** `data-scrolls` is the only way to scroll down, because a shared style sheet gives the scroll to the marked element and lint refuses every other way. Each application exports its pieces as one `DesignSystem`. A shared test proves in Chromium that unmarked pieces do not scroll, and a shared walk proves that on every screen only marked ones do. The component test runs in Vitest's browser mode, a new development dependency that drives the Playwright already installed.

## Consequences

- `+` The rule no longer depends on a reader. A missing mark removes the scroll, and a wrong scroll turns the pull request red.
- `+` The written exceptions go away.
- `+` The next site starts with a list, a viewer and a sheet that hold the rule.
- `-` A screen that needs another kind of scroll needs a new mark, which is a change to the shared contract.
- `-` CI gains a browser job for each application a pull request changes.
- `-` A state nobody listed in the walk is not tested.
- `~` Each application keeps its own components and look.

## Alternatives considered

### Option A — marked components and a walk of every screen (chosen)

- **Raised by:** operator
- **Summary:** Scrolling is a property a component declares. One test per component and one over every screen check it.
- **Strengths:**
  - One test holds for every screen of every application.
  - The marks cover the lists and viewers that scroll today.
- **Costs:**
  - The scrolling elements of nine applications move to the shared mark.
  - One browser job per changed application.
- **Rationale:** It is the only option that sees both the cause, in a component, and the effect, on a screen.

### Option B — a walk of every screen, without marks (rejected)

- **Raised by:** author
- **Summary:** The walk guesses from the document whether a scroller holds one list, as the measure of today does.
- **Strengths:** No component changes.
- **Costs:** The guess reads the elements inside a scroller, so a wrong structure passes, and the next site gains no piece.
- **Rejection rationale:** It loses on speeding up the next site, and its message cannot say which component is at fault.

### Option C — do nothing (rejected)

- **Raised by:** author
- **Summary:** The lint rule, its exceptions and the reminder after a screenshot stay.
- **Strengths:** No work and no added CI.
- **Costs:** A page that is too tall reaches the operator.
- **Rejection rationale:** It loses on one test for every screen.

## Scores

|             | Option A | Option B | Option C |
|---|---|---|---|
| Does it change the app for its users | ✓ a scrolling screen cannot merge | ✓ a scrolling screen cannot merge | ✗ a scrolling screen can merge |
| One test that holds for every screen | ✓ the walk reads the marks | ✓ the walk guesses | ✗ none |
| Works with the design systems as they are | ✗ three sheets have to change | ✓ nothing changes | ✓ nothing changes |
| Speeds up the next site | ✓ shared contract | ✗ none | ✗ none |

## Implementation pointers

- Spec: [scrollable-components](../features/meta/scrollable-components/spec/spec.md)
- Related ADRs: ADR-2026-11-03T1438 keeps React Aria for Pragma's primitives.
