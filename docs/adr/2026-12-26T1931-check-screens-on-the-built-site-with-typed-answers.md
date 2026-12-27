# ADR-2026-12-26T1931: Every screen is measured on the built site, with typed answers in place of the API

- **Status:** accepted
- **Date:** 2026-12-26
- **Deciders:** hugoleborso
- **Tags:** every-screen-in-one-command, front end, testing

## Context

PR #595 took ten visual passes by agents to find what did not fit on six screen sizes. The operator wants one command per application to find it. He prefers component tests to end-to-end tests, because the second are too slow, and wants no comparison of images. A prototype mounted Pragma's screens as components in Vitest's browser mode and measured 818 of them in 65 seconds, about 80 ms each. Since then Pragma keeps its data on the phone, in modules that live as long as the page. The other applications also hold their state in such modules. The spec is [every-screen-in-one-command](../features/meta/every-screen-in-one-command/spec/spec.md).

## Criteria

| Criterion | Raised by | Weight | Why it matters | How it is measured |
|---|---|---|---|---|
| Does it change the app for its users | operator | high | A screen that does not fit hides an action | A defect of PR #595 put back turns the run red |
| Speed | operator | high | End-to-end tests are too slow to run on each change | Milliseconds per measured screen |
| Cost of one more application | operator | high | Nine applications need it | The code an application writes besides its list of screens and its fixtures |
| No state left from one screen to the next | author | medium | A leak makes a run red or green by its order | What each application must reset by hand |

## Decision

**Open the built site in Chromium, once per screen and in a fresh browser context, and answer its API from fixtures typed by the application's API types.** No API and no database run. One load is measured on every size and condition. The run drives the Playwright the repository already has, so no dependency is added.

## Consequences

- `+` The page measured is the page shipped, with its entry point, its fonts, its styles and its banners.
- `+` An application writes a list of screens and fixtures, and no code that mounts or resets it.
- `+` An API change breaks the type check of the fixtures.
- `-` A run builds the site first.
- `-` A state no answer and no step can create is not measured.
- `-` The engine is Chromium. Safari stays with `scripts/iphone.sh`.
- `~` The rules of the API are not tested here, only the screens.

## Alternatives considered

### Option A — the built site with typed answers (chosen)

- **Raised by:** author
- **Summary:** A small server in the test gives the built files and the answers.
- **Strengths:**
  - A context per screen leaves nothing behind.
  - One load serves every size and condition.
- **Costs:** A build before each run.
- **Rationale:** It is the fastest per measured screen and asks the least of an application.

### Option B — each screen mounted as a component in Vitest's browser mode (rejected)

- **Raised by:** operator
- **Summary:** The prototype's way. The application's root component is mounted in a shared page.
- **Strengths:** No build, and the test runner the repository knows.
- **Costs:** A development dependency, and code in each application to mount it and reset its modules.
- **Rejection rationale:** It loses on speed, the reason the operator prefers it, and on the cost of one more application.

### Option C — the seeded application, with its API and database (rejected)

- **Raised by:** author
- **Summary:** `scripts/dev-server.sh` serves the application, and the walk signs in.
- **Strengths:** No fixture to write.
- **Costs:** A database in each run, and only the states the seed holds.
- **Rejection rationale:** It is the end-to-end test the operator finds too slow, and it cannot show the longest texts or a refused read.

## Scores

|             | Option A | Option B | Option C |
|---|---|---|---|
| Does it change the app for its users | ✓ finds them on the shipped page | ✓ finds them on the components | ✓ finds them on the seed's states |
| Speed | ✓ about 38 ms per measured screen on Pragma's sign-in page, six sizes per load | ✗ about 80 ms | ✗ not measured, and an API and a database to start |
| Cost of one more application | ✓ screens and fixtures | ✗ mounting and resetting too | ✓ screens only |
| No state left from one screen to the next | ✓ a new context | ✗ by hand | ✗ one database |

## Implementation pointers

- Command: `scripts/screens.sh`, documented in [10](../standards/10-testing.md), *Every screen fits*.
- The marks on scrolling components of the prototype are left to the pull request on the shared design system.
