# Technical validation — The concert poster fills its part of the ticket

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (a Tier 1 change, no plan by design)
- Branch: claude/brave-gauss-zk8kox
- Base: 1896466d627175b41b267458d88ea132ed8e9a0c
- Run at: 2026-12-09T12:04:28Z
- Round: 1
- Reviewed: 5560beda2bd04572681346cfd4908b2faad83a0d
- Touched workspaces: @borso-app/pragma

The spec is in the short form (*What a fan sees*, *Out of scope*). Category A and D rows come from the five *What a fan sees* bullets, split where a bullet makes two claims. *Cause* is a measurement, not a behaviour, and gets no row. Both *Out of scope* bullets are deferrals and get no row. The files come from the diff (two commits, no merge from `main`). HEAD did not move during the review.

7 use cases routed to /visual-validation; out of scope for this report. They are D01, D02, D04, D07, D08, D10 and D12: layout, size and scroll claims that only a running browser can show.

To check that the new `ticket-split` and `ticket-stacked` custom variants compile, the site was built into the scratchpad (`vite build`, since deleted). The CSS holds every variant used, for example `@media (min-width:64rem){.ticket-split\:grid-cols-\[auto_28rem\]:where([data-ticket-split=lg],[data-ticket-split=lg] *){grid-template-columns:auto 28rem}}` and `@media not all and (min-width:64rem){.ticket-stacked\:w-fit:where([data-ticket-split=lg],…)`. It also holds `md:ticket-stacked:mx-auto` nested in both media queries and `contain-inline-size` as `--tw-contain-size:inline-size`.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | What a fan sees 1 | Wide screen: the details column has a fixed width and sets the height. The poster part takes the poster's width at that height. | apps/pragma/site/src/components/organisms/ConcertTicket.tsx:56-61, 69-71 | `'ticket-split:grid ticket-split:w-fit ticket-split:max-w-full ticket-split:grid-cols-[auto_28rem]'`; `'flex overflow-hidden bg-stage-bg ticket-split:h-0 ticket-split:min-h-full '`; `'ticket-split:h-full ticket-split:w-auto ticket-split:max-w-none'` | PASS |
| A02 | What a fan sees 1 | The poster is not cropped (no `object-contain` letterbox, no `object-cover`) | ConcertTicket.tsx:58-61 | `'block max-w-full ticket-stacked:h-auto ticket-stacked:w-auto '` … `object-contain` removed, no `object-cover` added | PASS |
| A03 | What a fan sees 2 | 28rem details column | ConcertTicket.tsx:71 | `ticket-split:grid-cols-[auto_28rem]` | PASS |
| A04 | What a fan sees 2 | A ticket with a poster goes side by side from 1024 px | ConcertTicket.tsx:68, 243; tokens.css:418-422 | `split: 'lg',`; `<article data-ticket-split={look.split} …>`; `@media (width >= 64rem) { &:where([data-ticket-split='lg'], [data-ticket-split='lg'] *) { @slot; } }` | PASS |
| A05 | What a fan sees 2 | Between 1024 and 1279 px the page's side margin drops from 48 px to 20 px | apps/pragma/site/src/routes/concerts/ConcertsLandingPage.tsx:47 | `md:px-12 lg:max-xl:px-5` (compiled: `@media not all and (min-width:80rem){.lg\:max-xl\:px-5{padding-inline:calc(var(--spacing) * 5)}}` inside `min-width:64rem`) | PASS |
| A06 | What a fan sees 2 | Below 1024 px a ticket with a poster stacks like on a phone | tokens.css:424-435; ConcertTicket.tsx:69-70 | `@media (width < 64rem) { &:where([data-ticket-split='lg'], …) { @slot; } }`; `'flex flex-col ticket-stacked:w-fit …'` | PASS |
| A07 | What a fan sees 2 | A ticket without a poster keeps its 768 px breakpoint | ConcertTicket.tsx:87-88; tokens.css:412-416 | `split: 'md',`; `ticket: 'flex flex-col ticket-split:w-full ticket-split:max-w-240 ticket-split:flex-row'`; `@media (width >= 48rem)` | PASS |
| A08 | What a fan sees 3 | Stacked: the poster's height is capped so the top of the date band shows above the action bar | ConcertTicket.tsx:60 | `'ticket-stacked:max-h-[calc(100svh-200px-max(28px,env(safe-area-inset-bottom)))] '` | PASS (whether 200 px leaves the date band visible is routed, D07) |
| A09 | What a fan sees 3 | Stacked: the ticket's width follows the poster at that height, centred | ConcertTicket.tsx:57, 70 | `ticket-stacked:w-fit ticket-stacked:max-w-full ticket-stacked:self-center`; the other parts carry `STACKED_PART_CLASS = 'ticket-stacked:contain-inline-size'` (line 55) so they do not widen the ticket | PASS |
| A10 | What a fan sees 4 | Nothing changes for a ticket without a poster | ConcertsLandingPage.tsx:47 | `lg:max-xl:px-5` is unconditional, so it reaches a ticket without a poster too. Failing case (inferred from the CSS, not measured): a concert with `posterUrl: null` at 1024 px wide. Before, the ticket was `min(100%, 960px)` of 1024 − 96 = 928 px. Now it is min(1024 − 40, 960) = 960 px. The PragmaMark header also moves 28 px left, from 1024 to 1279 px. Spec bullet 2 asks for the margin drop without a condition, so the two bullets conflict for this case (see Notes). Introduced: this branch; Fix size: one line | FAIL (non-blocking) |
| A11 | What a fan sees 4 | Nothing changes in a no-poster ticket's own classes | ConcertTicket.tsx:38, 87-104 | Old `TICKET_CLASS` `'flex flex-col … md:w-full md:max-w-240 md:flex-row md:rounded-sheet'` is now `TICKET_CLASS` + `look.ticket`, with `md:` → `ticket-split:` keyed to `'md'`. The added `ticket-stacked:contain-inline-size` sits on stretched children of a full-width column, so their width does not change (inferred) | PASS |
| A12 | What a fan sees 5 | At 375 px the page does not scroll sideways | ConcertTicket.tsx:57, 70 | `ticket-stacked:max-w-full`, poster `max-w-full` | PASS (runtime check routed, D12) |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the four changed `.ts(x)` files | exit 0, no output | PASS |
| B02 | Formatting | `pnpm exec oxfmt --check` on the five changed source files | "All matched files use the correct format." | PASS |
| B03 | No abbreviations / 1-letter locals, names carry intent | read in full | New names `TicketSplit`, `STACKED_PART_CLASS`, `POSTER_PART_CLASS`, `split`, `ticket` say what they hold. None found | PASS |
| B04 | Magic numbers and strings are named constants | read in full | `'ticket-stacked:max-h-[calc(100svh-200px-max(28px,env(safe-area-inset-bottom)))] '` at ConcertTicket.tsx:60. The 200 px is the header plus the action bar plus the visible date-band top, but nothing says so. The 365 px and 275 px it replaces had the same shape. Introduced: this branch (value); Fix size: one line (a comment naming what the 200 px adds up to) | FAIL (non-blocking) |
| B05 | Type assertions only `as const` / `as unknown`, no `any` | `grep -nP '\bany\b\|\bas (?!const\|unknown)'` on changed source | none found; `as const satisfies Readonly<Record<TicketLayout, TicketLook>>` at ConcertTicket.tsx:106 | PASS |
| B06 | `noUncheckedIndexedAccess` | read in full | the only new index is `LOOK_BY_LAYOUT[layout]` on a `Record` keyed by the `TicketLayout` union | PASS |
| B07 | `useEffect` is a smell | `grep -nE '\buseEffect\('` on changed files | none found | PASS |
| B08 | 01-naming: "a rule in an `INVARIANTS.md` [is] still true" | read INVARIANTS.md in full | `From 768 px the ticket's buttons wrap to another row rather than leave it.` at apps/pragma/site/src/routes/concerts/INVARIANTS.md:26-27. Failing case: a concert with a poster at 900 px wide. The actions keep `fixed inset-x-0 bottom-0` and get no `flex-wrap`, because `ticket-split:flex-wrap` (ConcertTicket.tsx:52) applies from 1024 px for a poster ticket. Introduced: this branch; Fix size: one line | FAIL (non-blocking) |
| B09 | 01-naming: "a rule in an `INVARIANTS.md` [is] still true" | read INVARIANTS.md in full | `except on a phone when the concert has a poster, where it moves after the prize coupon` at INVARIANTS.md:15-16. `ticket-stacked:order-last` (ConcertTicket.tsx:84) now applies to any width under 1024 px, so a tablet at 900 px also moves it. The test name at ConcertsLandingPage.test.tsx:130 says "on a phone" too. Introduced: this branch (the width moved); Fix size: two lines | FAIL (non-blocking) |
| B10 | 01-naming: an invariant promising behaviour carries `Held by:` | read INVARIANTS.md | the rewritten poster rule is held by `› sizes the poster part to the poster, so no band shows beside it` (INVARIANTS.md:75). The new test `keeps the side-by-side ticket from 768 px when the concert has no poster` has no `Held by:` line, but it holds no new written rule | PASS |
| B11 | 01-naming: a comment documents what the code cannot say | read in full | no comment added | PASS |
| B12 | 05-frontend: a route composes organisms and owns no layout primitive | ConcertsLandingPage.tsx:47 | the branch only adds `lg:max-xl:px-5` to the page's existing `<main>` padding. The page already owned that padding | PASS |
| B13 | 05-frontend: a prop set has not grown a family of booleans | ConcertTicket.tsx:22-24 | `TicketLook` gains `split: TicketSplit` (`'md' \| 'lg'`), a variant string, and `ticket: string` | PASS |
| B14 | 08-styling: a size in the page's flow uses `svh`, never `dvh` | ConcertTicket.tsx:60 | `100svh` | PASS |
| B15 | 08-styling: more than two visual variants go through `cva` or a lookup record | ConcertTicket.tsx:66-106 | the layouts stay in the `LOOK_BY_LAYOUT` record. The removed `POSTER_FIT_CLASS[concert.prize === null ? …]` conditional is gone | PASS |
| B16 | 10-testing: a test name states the behaviour and the condition | ConcertsLandingPage.test.tsx:139, 156 | `sizes the poster part to the poster, so no band shows beside it`; `keeps the side-by-side ticket from 768 px when the concert has no poster` | PASS |
| B17 | 01-naming: a file name says what the file holds | apps/pragma/site/src/styles/tokens.css:410-435 | the custom variants go in `tokens.css`, beside the existing `@custom-variant while-typing` at line 3 | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma exec vitest run --project core --changed 1896466d627175b41b267458d88ea132ed8e9a0c --coverage --reporter=verbose` | 0 | PASS. 3 files, 43 tests, coverage thresholds met. The run includes the feature's own `site/src/routes/concerts/ConcertsLandingPage.test.tsx` (all 18 tests) plus `site/src/lib/design-tokens.utils.test.ts`, which checks that the source uses only utilities the stylesheet generates, and `site/src/App.test.tsx` |
| C02 | @borso-app/pragma | `test:e2e --changed` | not run | not run: no api/ or domain/ file changed |
| C03 | @borso-app/pragma | `scripts/mutate-changed.sh` | not run | not run: no `.core`, `.utils` or `.adapter` file changed |
| C04 | @borso-app/pragma | every `*.utils.ts` has a sibling `*.utils.test.ts` | 0 missing of 63 | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 1: the poster touches every edge of its part on a wide screen, at the details column's height | browser layout | routed to /visual-validation |
| D02 | 2: the side-by-side ticket is 980 px wide with the A4 poster and the operator's message | browser measurement | routed to /visual-validation |
| D03 | 2: a ticket with a poster takes the 1024 px split | `it('sizes the poster part to the poster, so no band shows beside it')` at apps/pragma/site/src/routes/concerts/ConcertsLandingPage.test.tsx:139; fails at `expect(ticket?.dataset.ticketSplit).toBe('lg');` (line 151). **structural:** `@media (width >= 64rem)` for `'lg'` at tokens.css:418 is the 1024 px | PASS |
| D04 | 2: between 1024 and 1279 px the page margin is 20 px and the ticket fits | browser layout | routed to /visual-validation |
| D05 | 2: below 1024 px a ticket with a poster stacks | same test, line 152: `expect(ticket?.className).toContain('ticket-stacked:w-fit');` with `'lg'` at line 151. **structural:** `@media (width < 64rem)` at tokens.css:430 | PASS |
| D06 | 2: a ticket without a poster keeps its 768 px breakpoint | `it('keeps the side-by-side ticket from 768 px when the concert has no poster')` at ConcertsLandingPage.test.tsx:156; fails at `expect(venue.closest('article')?.dataset.ticketSplit).toBe('md');` (line 161) | PASS |
| D07 | 3: the top of the date band shows above the action bar on the first phone screen | browser layout at 393×852 | routed to /visual-validation |
| D08 | 3: the stacked ticket's width follows the poster, centred, with no band beside it | browser layout | routed to /visual-validation |
| D09 | 4: nothing is cropped (no `object-contain` letterbox) | ConcertsLandingPage.test.tsx:146 `expect(poster.className).not.toContain('object-contain');` and line 150 `expect(poster.className).toContain('ticket-split:h-full');` | PASS |
| D10 | 4: nothing is cropped at runtime (the image's box equals its part's box) | browser layout | routed to /visual-validation |
| D11 | 4: nothing changes for a ticket without a poster | D06's assertion at line 161 holds the breakpoint. The page margin change is A10 | PASS |
| D12 | 5: at 375 px wide the page does not scroll sideways | browser layout | routed to /visual-validation |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Does the diff write to a database or keep state? | `git diff <base>...HEAD --name-only \| grep -E '\.(service\|repository\|controller)\.ts$\|/api/\|/domain/'` prints nothing (exit 1). The diff only changes site class strings, a stylesheet, a test and an invariants file. No module-level variable was added | PASS |

## Blocking findings

- none

## Non-blocking findings

- A10: `lg:max-xl:px-5` also applies to a concert without a poster. At 1024 px that ticket grows from 928 to 960 px (inferred from the CSS), against "Nothing changes for a ticket without a poster".
- B04: the `200px` in the stacked poster cap has no line saying what it adds up to.
- B08: INVARIANTS.md:26-27 says the ticket's buttons wrap from 768 px. A poster ticket's buttons stay in the fixed bottom bar until 1024 px.
- B09: INVARIANTS.md:15-16 and the test name at ConcertsLandingPage.test.tsx:130 say "on a phone". The message now moves after the coupon at any width under 1024 px for a poster ticket.

## Notes

- Spec bullets 2 and 4 disagree for a concert without a poster between 1024 and 1279 px. Bullet 2 lowers "the page's side margin" with no condition. Bullet 4 says nothing changes for that ticket. Should the margin drop only when the ticket has a poster (for example `lg:max-xl:has-[[data-ticket-split=lg]]:px-5`), or should the spec say the no-poster ticket can widen to 960 px there?
- `ACTIONS_CLASS` adds `md:ticket-stacked:mx-auto md:ticket-stacked:max-w-120` (ConcertTicket.tsx:52). Between 768 and 1023 px, a poster ticket's fixed action bar is centred and capped at 480 px. No spec bullet names this. Is it meant to be part of "stacks like on a phone"?
- The grid sizing in A01 relies on a `h-0 min-h-full` poster part, so the poster adds nothing to the row height, and on an `auto` column taking the image's width at that height. Only a browser can confirm the column takes the scaled width rather than the image's natural width. That is D01, routed.

## Verdict: PASS
