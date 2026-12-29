# Defects found before the review

The operator asked for this kaizen on 2026-12-29, one improvement on the rework
between implementation and merge, and one on the hooks and the defects. No pull
request was swept. Nothing merges without him.

He gets a finished feature sooner when the first review passes. The next
maintainer inherits two checks that plant the defect themselves.

| # | Seen | Evidence | Decision |
| --- | --- | --- | --- |
| 01 | 128 of 308 blocking findings are a behaviour no test holds | the oldest December technical report of each feature, 81 failed out of 104, read on 2026-12-29 | dantotsu, being rewritten on this branch: its cause did not hold |
| 02 | 18 of 27 shell gates had no test, and 3 accepted their own defect | `scripts/planted-defects.test.ts`, run before the fixes | dantotsu, being rewritten on this branch: its cause did not hold |
| 03 | Three hooks read the artifact or end-of-turn tools by a name this session does not have: `kaizen-sweep-is-seeded`, `mockup-reads-visual-rules`, `mockup-copy`. `screens-shown` did not count a page published by the new tools | the tools of the session of 2026-12-29: `WrapUp`, `mcp__claude-artifacts__guide`, `mcp__claude-artifacts__publish_files` | fixed here, both names are read. `mockup-copy` had fired on 2026-12-26 under the old name, so some sessions still have it. Nothing warns of the next renaming |
| 04 | 8 hooks have no recorded firing | `node scripts/hooks/firings.ts report`, whose record starts on 2026-12-24 | kept. Five days of silence prove nothing. Two of the eight are in row 03, three were written on 2026-12-26 or later, `no-shared-checkout-switch` is silent in a cloud session by design, and `no-hand-drawn-art` and `subagent-no-staging` guard rare acts |

## Behaviours

1. A new `scripts/check-*.sh` with no planted defect fails `scripts/planted-defects.test.ts`.
2. Each shell gate is silent on its clean case and names its planted defect.
3. `scripts/wiring-survivors.sh <base> apps/<app>` grades the handlers, flags, calls and conditions that hold a changed line of a component or page, and the components written on changed lines. A change inside the body of a function grades its own lines. A change outside it, such as the dependencies of an effect, grades the whole call.
4. It prints one line per wire no test would miss, the outermost one when they nest, and exits 1 when there is one.
5. Opening a pull request that changes an app needs `validation/covering-tests.md` beside each spec that lists behaviours: a row for each rank of the list, each naming a title its test file holds, or `visual` or `structural` with a reason.
6. The four hooks of row 03 answer to the old and the new tool names.

## Success

| Figure | Before | Target | Read with |
| --- | --- | --- | --- |
| Blocking « test coverage of spec » findings in first technical reviews | 128 in 81 failed first reports, 1.6 each, December 2026 | 0.8 each, a guess | the blocking D rows of the oldest report in each `docs/features/*/*/validation/` |

## Out of scope

- A hook that refuses a pull request whose wires were not graded. The list has to prove useful first.
- The services of the API, whose tests need a database for each mutant.
