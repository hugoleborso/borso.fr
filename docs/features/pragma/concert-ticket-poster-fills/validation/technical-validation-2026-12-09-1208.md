# Technical validation — The concert poster fills its part of the ticket

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (a Tier 1 change, no plan by design)
- Branch: claude/brave-gauss-zk8kox
- Base: 1896466d627175b41b267458d88ea132ed8e9a0c
- Run at: 2026-12-09T12:10:00Z
- Round: 2
- Reviewed: 8ee0e1b997a70524874ef167c71d79f9bf5e54e0
- Touched workspaces: @borso-app/pragma

Round 2 reads only `git diff 5560beda2bd04572681346cfd4908b2faad83a0d..HEAD`. Two commits: `ef7f7e6b` adds the round-1 reports, and `8ee0e1b9` changes one class in `ConcertsLandingPage.tsx`, renames one test, rewrites two `INVARIANTS.md` rules and adds two sentences to spec bullets 2 and 3. No merge from `main`. HEAD did not move during the review. The fix commits carry no new scope beyond files round 1 read.

Round 1 had no blocking finding, so the round-1 rows below re-check the four non-blocking findings the fix commit names. B04 is partly dismissed by a reason in the commit message, and its row checks that reason.

The spec amendment adds two claims. A13 and A14 check them. 1 use case routed to /visual-validation; out of scope for this report (D13, the margin condition at a width).

To check that the new variant compiles, the site was built into the scratchpad (`vite build`, since deleted). The CSS holds `@media not all and (min-width:80rem){.lg\:max-xl\:has-\[\[data-ticket-split\=lg\]\]\:px-5:has([data-ticket-split=lg]){padding-inline:calc(var(--spacing) * 5)}}}`, closed inside the `min-width:64rem` block. No `.lg\:max-xl\:px-5` rule remains (count 0).

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A13 | What a fan sees 2 (amended) | "The margin drops only on a page whose ticket has a poster" | apps/pragma/site/src/routes/concerts/ConcertsLandingPage.tsx:47; apps/pragma/site/src/components/organisms/ConcertTicket.tsx:68, 87, 243 | `md:px-12 lg:max-xl:has-[[data-ticket-split=lg]]:px-5`; `split: 'lg',` (poster), `split: 'md',` (no poster); `<article data-ticket-split={look.split} …>`. The `:has([data-ticket-split=lg])` selector (0,2,0) outranks `md:px-12` (0,1,0), so it wins only when a poster ticket is on the page | PASS |
| A14 | What a fan sees 3 (amended) | The cap is the screen's small height less 200 px and the bottom safe area | ConcertTicket.tsx:60 (unchanged since round 1) | `ticket-stacked:max-h-[calc(100svh-200px-max(28px,env(safe-area-inset-bottom)))]` | PASS (see Notes on the 28 px floor) |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A10 (non-blocking): the 20 px margin also widened a ticket without a poster at 1024 px | `8ee0e1b9` apps/pragma/site/src/routes/concerts/ConcertsLandingPage.tsx:47 `lg:max-xl:has-[[data-ticket-split=lg]]:px-5`. A no-poster ticket carries `data-ticket-split="md"`, which the selector does not match, so its margin stays 48 px | PASS |
| R02 | B04 (non-blocking), dismissed in part: "Tailwind needs the class written out, so the number cannot become a constant" | `8ee0e1b9` spec.md bullet 3 now says what the 200 px adds up to. The reason holds: Tailwind generates a utility only from a class string it finds whole in the source, so `max-h-[calc(100svh-${OFFSET}px…)]` would produce no CSS. The design-tokens test `site/src/lib/design-tokens.utils.test.ts` (21 tests, passing) checks the source uses only generated utilities. The explanation sits in the spec, not beside the line, which is still a reader's detour but no defect | PASS |
| R03 | B08 (non-blocking): INVARIANTS.md said the buttons wrap from 768 px | `8ee0e1b9` apps/pragma/site/src/routes/concerts/INVARIANTS.md:25-27 `Once the ticket sits side by side (768 px, or 1024 px with a poster), its buttons wrap to another row`. Matches `ticket-split:flex-wrap` at ConcertTicket.tsx:52 keyed to `split` | PASS |
| R04 | B09 (non-blocking): INVARIANTS.md and the test name said "on a phone" | `8ee0e1b9` INVARIANTS.md:16-17 `except when a ticket with a poster is stacked, below 1024 px, where it moves after the prize coupon`; ConcertsLandingPage.test.tsx:130 `it('moves the message after the prize coupon on a stacked ticket only when the concert has a poster'`; the `Held by:` line at INVARIANTS.md:75 is renamed to match | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B18 | Lint clean | `pnpm exec oxlint --type-aware apps/pragma/site/src/routes/concerts/ConcertsLandingPage.tsx apps/pragma/site/src/routes/concerts/ConcertsLandingPage.test.tsx` | exit 0, no output | PASS |
| B19 | Formatting | `pnpm exec oxfmt --check` on the same two files | "All matched files use the correct format." exit 0 | PASS |
| B20 | 01-naming: a rule in an `INVARIANTS.md` is still true, and its `Held by:` names an existing test | read the changed rules and grep the test | INVARIANTS.md:75 `› moves the message after the prize coupon on a stacked ticket only when the concert has a poster` matches ConcertsLandingPage.test.tsx:130 exactly | PASS |
| B21 | 05-frontend: a route composes organisms and owns no layout primitive | ConcertsLandingPage.tsx:47 | the change only conditions the page's own existing `<main>` padding. It reads the ticket's state through a DOM attribute the organism already exposes, with no new prop | PASS |
| B22 | Type assertions, `any`, `useEffect`, magic numbers, indexed access | grep on the two changed source files | none introduced; the diff touches one class string and one test name | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C05 | @borso-app/pragma | `pnpm --filter @borso-app/pragma exec vitest run --project core --changed 5560beda2bd04572681346cfd4908b2faad83a0d --coverage --reporter=verbose` | 0 | PASS. 3 files, 43 tests: `site/src/routes/concerts/ConcertsLandingPage.test.tsx` (20), `site/src/lib/design-tokens.utils.test.ts` (21), `site/src/App.test.tsx` (2) |
| C06 | @borso-app/pragma | `test:e2e --changed` | not run | not run: no api/ or domain/ file changed |
| C07 | @borso-app/pragma | `scripts/mutate-changed.sh` | not run | not run: no `.core`, `.utils` or `.adapter` file changed |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D13 | 2 (amended): between 1024 and 1279 px the margin drops only when the ticket has a poster | browser layout at a width | routed to /visual-validation |
| D14 | 2 (amended): the margin condition keys on the poster ticket's attribute | `it('sizes the poster part to the poster, so no band shows beside it')` at ConcertsLandingPage.test.tsx:139 asserts `'lg'` on a poster ticket (`expect(ticket?.dataset.ticketSplit).toBe('lg');`), and `it('keeps the side-by-side ticket from 768 px when the concert has no poster')` at :156 asserts `.toBe('md')`. **structural:** the selector `has-[[data-ticket-split=lg]]` at ConcertsLandingPage.tsx:47 matches only the first | PASS |
| D15 | 3 (amended): the cap subtracts 200 px and the bottom safe area | **structural:** the literal `calc(100svh-200px-max(28px,env(safe-area-inset-bottom)))` at ConcertTicket.tsx:60; whether it leaves the date band visible is round 1's D07, routed | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E02 | none | Does the round-2 diff write to a database or keep state? | `git diff 5560beda..HEAD --stat` lists one class string, one test name, an invariants file, the spec, two reports and the kaizen log. No service, repository, controller, api or domain file, and no module-level variable | PASS |

## Blocking findings

- none

## Non-blocking findings

- none

## Notes

- Spec bullet 3 now says the cap subtracts "the bottom safe area". The code subtracts `max(28px, env(safe-area-inset-bottom))`, so a screen with no safe area still loses 28 px. Does the spec mean the action bar's bottom padding, which is that `max`, rather than the safe area alone?
- `lg:max-xl:has-[[data-ticket-split=lg]]:px-5` matches any descendant of `<main>` with that attribute. Only one ticket renders today (`shows only the next concert`), so the condition is the ticket's. Would a second poster component on the page be expected to narrow the margin too?

## Verdict: PASS
