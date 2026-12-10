# Technical validation — The concert poster fills its part of the ticket

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (a Tier 1 change, no plan by design)
- Branch: claude/brave-gauss-zk8kox
- Base: 8ee0e1b997a70524874ef167c71d79f9bf5e54e0
- Run at: 2026-12-09T12:29:15Z
- Round: 1
- Reviewed: 8d00aed27a32e2978404cd63f31c95af72d0d4d4
- Touched workspaces: @borso-app/pragma

The diff `8ee0e1b9...HEAD` is one commit of code (`8d00aed2`) plus the round-2 report of the earlier base. It touches `PreviewImage.tsx`, `ConcertTicket.tsx`, one test file, `INVARIANTS.md`, the spec, two reports and the kaizen log. No merge from `main`. HEAD did not move during the review, and tests and probes ran in the working tree at that SHA.

The spec is in the short form. Category A takes one row per claim of *What a fan sees*. Bullets 1 and 2 are unchanged since the base and their code is untouched, so their rows quote the code at HEAD. The *Cause* section describes the old layout and *Out of scope* is deferral, so neither gets a row.

9 use cases routed to /visual-validation; out of scope for this report.

Two probes ran against the running `pragma` dev server (`http://localhost:5174/`) with `agent-browser`, the upcoming read routed to a body carrying an 877×1245 test poster served from a scratchpad server that can delay its answer. The server and its script are deleted. The site was also built into the scratchpad to check the two new utilities compile, and the build is deleted.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | What a fan sees 1 | Side by side, the details column keeps a fixed width and the poster's part takes the poster's width at the ticket's height | apps/pragma/site/src/components/organisms/ConcertTicket.tsx:57, 65, 75 | `ticket-split:h-0 ticket-split:min-h-full`; `ticket-split:h-full ticket-split:w-auto ticket-split:max-w-none`; `ticket-split:grid-cols-[auto_28rem]`. The new `aspect-[auto_210/297]` (:63) yields to the poster's own ratio once it has one (`auto`) | PASS |
| A02 | What a fan sees 2 | A ticket with a poster sits side by side from 1024 px; one without keeps 768 px | ConcertTicket.tsx:72, 91, 251 | `split: 'lg',` (poster), `split: 'md',` (date), `data-ticket-split={look.split}` | PASS |
| A03 | What a fan sees 3 (amended) | The cap is the small height less 200 px and less the action bar's bottom padding, the safe area and at least 28 px | ConcertTicket.tsx:64, 52 | `ticket-stacked:max-h-[calc(100svh-200px-max(28px,env(safe-area-inset-bottom)))]`, and the action bar `pb-[max(28px,env(safe-area-inset-bottom))]` uses the same `max` | PASS |
| A04 | What a fan sees 4 (amended) | A ticket without a poster changes only as bullet 7 says | ConcertTicket.tsx:255, 258 | `concert.posterUrl !== null && stackedWidth.ticket,`; the image and its width classes render only in the `posterUrl !== null` branch. The only other change on the `date` look is the venue class at :107 (A09) | PASS |
| A05 | What a fan sees 5 (amended) | While the poster loads, or if it fails, its part keeps the A4 proportions | ConcertTicket.tsx:63 | `'block aspect-[auto_210/297] max-w-full ticket-stacked:h-auto '`; the build emits `.aspect-\[auto_210\/297\]{aspect-ratio:auto 210/297}`. See Notes on a stacked ticket whose cap binds | PASS |
| A06 | What a fan sees 5 (amended) | A stacked ticket keeps the full width until the poster has loaded, then takes the poster's width (first load) | ConcertTicket.tsx:58-60, 246-248, 266 | `loading: { ticket: 'ticket-stacked:w-full', poster: 'ticket-stacked:w-full' },` / `loaded: { ticket: 'ticket-stacked:w-fit', poster: 'ticket-stacked:w-auto' },`; `STACKED_WIDTH_CLASS[loadedPosterUrl === concert.posterUrl ? 'loaded' : 'loading']`; `onLoad={() => setLoadedPosterUrl(concert.posterUrl)}`. Probe at 375×667: after load the ticket is 313.2 px and the poster 309.2×439.0, ratio 0.7044 = natural 877/1245 | PASS |
| A07 | What a fan sees 5 (amended) | "then takes the poster's width" holds after the poster has loaded | ConcertTicket.tsx:248, 266; apps/pragma/site/src/lib/queries/concert-registrations.queries.ts:40, 61; apps/pragma/api/src/concert-registrations/concert-registrations.service.ts:62 | The loaded state is keyed on the URL, `loadedPosterUrl === concert.posterUrl`. `useUpcomingConcerts` has `staleTime: STALE_ON_EVERY_VISIT_MS` (`= 0`) and no `refetchOnWindowFocus: false`, and the API mints a fresh presigned URL on every read (`mintChartGetUrl({ objectKey: posterS3Key, now })`). Failing case, measured at 375×667: poster loaded, ticket 313.2 px. The fan leaves the tab and comes back, the read refetches and returns a new `posterUrl`. The ticket snaps back to `ticket-stacked:w-full` (343 px) while Chrome keeps drawing the old poster in a 339×439 box, ratio 0.772 against the poster's 0.704, `object-fit: fill`, so the poster is stretched 9.6 % sideways until the new URL finishes downloading (screenshot taken: the poster's circle drawn as an ellipse). Before this diff the ticket stayed `w-fit`. That the production URL differs on each read is inferred from the per-request signature, not measured | FAIL (blocking) |
| A08 | What a fan sees 6 | At 375 px wide the page does not scroll sideways | ConcertTicket.tsx:74, 63 | `ticket-stacked:max-w-full ticket-stacked:self-center`; the image keeps `max-w-full`, and the loading width is `w-full`, never wider than its container | PASS |
| A09 | What a fan sees 7 | A ticket without a poster keeps a 32 px venue until 1024 px | ConcertTicket.tsx:106-107; apps/pragma/site/src/styles/tokens.css:139, 143 | `'bg-stage-bg px-5.5 pb-6 text-ticket-venue-hero …'`, `ticket-split:lg:text-ticket-venue-giant`; `--text-ticket-venue-hero: 32px;`, `--text-ticket-venue-giant: 60px;`. The build nests the giant size under `@media (min-width:48rem){@media (min-width:64rem){.ticket-split\:lg\:text-ticket-venue-giant:where([data-ticket-split=md],…)` | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware apps/pragma/site/src/components/atoms/PreviewImage.tsx apps/pragma/site/src/components/organisms/ConcertTicket.tsx apps/pragma/site/src/routes/concerts/ConcertsLandingPage.test.tsx` | exit 0, no output | PASS |
| B02 | Formatting | `pnpm exec oxfmt --check` on the same three files | "All matched files use the correct format.", exit 0 | PASS |
| B03 | Names carry intent, no abbreviations or one-letter locals | read both source files in full | `loadedPosterUrl`, `setLoadedPosterUrl`, `stackedWidth`, `STACKED_WIDTH_CLASS`; none found | PASS |
| B04 | Magic numbers and strings are named constants | read in full | the A4 ratio sits in the named `POSTER_IMAGE_CLASS` (:62-63); Tailwind generates a utility only from a class string written whole, so it cannot be a separate number | PASS |
| B05 | Type assertions only `as const` / `as unknown`, no `any` | `grep -nP '\bany\b\|\bas (?!const\|unknown)\w'` on the two source files | none; one `as const` at ConcertTicket.tsx:61 | PASS |
| B06 | `noUncheckedIndexedAccess` honoured | read in full | the only index is `STACKED_WIDTH_CLASS[… ? 'loaded' : 'loading']` (:248), a record keyed by a literal union, not an array | PASS |
| B07 | `useEffect` is a smell | `grep -nE '\buseEffect\('` on the changed files | none found; the state is written from the `load` event handler | PASS |
| B08 | Standards checklist (blueprint `organism-presentational`): "holds at most local view state" | read ConcertTicket.tsx in full | `useState<string \| null>(null)` at :246 is view state set by an event, no query, no server state | PASS |
| B09 | Standards checklist (blueprint `atom-plain`) | read PreviewImage.tsx in full | `readonly onLoad?: () => void;` passed straight to `<img … onLoad={onLoad} />` (:17); no other component imported | PASS |
| B10 | 05-frontend: "a prop set has not grown a family of booleans where one variant string belongs" | PreviewImage.tsx props | one optional callback, no boolean added | PASS |
| B11 | 08-styling: "a set of more than two visual variants goes through `cva` or a lookup record" | ConcertTicket.tsx:58-61 | two states held in the lookup record `STACKED_WIDTH_CLASS` rather than a conditional | PASS |
| B12 | 08-styling: "a size in the page's flow is built on `svh`, never `dvh`" | grep `dvh` | the cap uses `100svh` (:64); no `dvh` | PASS |
| B13 | 01-naming: "a rule in an `INVARIANTS.md` [is] still true" and carries a `Held by:` | apps/pragma/site/src/routes/concerts/INVARIANTS.md:13-15, 78 | `and the ticket takes its width once the poster has loaded. Until then, or if it never loads, the poster's part keeps the A4 proportions at full width.` Held by `› sizes the poster part to the poster, so no band shows beside it`, which exists at ConcertsLandingPage.test.tsx:139. The rule is false after a refetch, which is A07's defect, not the prose's | PASS |
| B14 | 10-testing: "a test name states the behaviour and the condition" | apps/pragma/site/src/routes/concerts/ConcertsLandingPage.test.tsx:139 | `it('sizes the poster part to the poster, so no band shows beside it'` now also asserts the loading state (`toContain('ticket-stacked:w-full')`, `toContain('aspect-[auto_210/297]')` at :146-147) before `fireEvent.load(poster)`. The name says nothing of the poster loading. Introduced: this branch; Fix size: one file (split it into its own `it`, and update `Held by:` at INVARIANTS.md:78) | FAIL (non-blocking) |
| B15 | 01-naming: "a comment documents something the code cannot say" | diff | no comment added | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma exec vitest run --project core --changed 8ee0e1b997a70524874ef167c71d79f9bf5e54e0 --coverage --reporter=verbose` | 0 | PASS. 7 files, 97 tests, among them the feature's own `site/src/routes/concerts/ConcertsLandingPage.test.tsx` (20), plus `ConcertPublicPagePanel.test.tsx` (8), `SetlistEntrySheet.test.tsx` (17), `design-tokens.utils.test.ts` (21), `SongDetailPage.test.tsx` (14), `SessionDetailPage.test.tsx` (15), `App.test.tsx` (2) |
| C02 | @borso-app/pragma | `test:e2e --changed` | not run | not run: no api/ or domain/ file changed |
| C03 | @borso-app/pragma | `scripts/mutate-changed.sh` | not run | not run: no `.core`, `.utils` or `.adapter` file or test changed |
| C04 | @borso-app/pragma | every `*.utils.ts` has a sibling `*.utils.test.ts` | 0 | PASS. 63 `*.utils.ts` under `apps/pragma`, none missing its test |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 1: the details column keeps a fixed width and sets the height; the poster's part takes the poster's width | browser layout at a width | routed to /visual-validation |
| D02 | 1: the poster touches every edge of its part and is not cropped | browser layout | routed to /visual-validation |
| D03 | 2: with the A4 poster and the operator's message the ticket is 980 px wide | browser measurement | routed to /visual-validation |
| D04 | 2: from 1024 px a ticket with a poster sits side by side | `it('sizes the poster part to the poster, so no band shows beside it')` at ConcertsLandingPage.test.tsx:139, `expect(ticket?.dataset.ticketSplit).toBe('lg');` at :154; **structural:** the `lg` arm of the `ticket-split` variant is `@media (width >= 64rem)` at tokens.css:417 | PASS |
| D05 | 2: between 1024 and 1279 px the side margin drops from 48 to 20 px | browser layout at a width | routed to /visual-validation |
| D06 | 2: the margin drops only on a page whose ticket has a poster | :154 asserts `'lg'` on a poster ticket, and `it('keeps the side-by-side ticket from 768 px when the concert has no poster')` at :159 asserts `expect(venue.closest('article')?.dataset.ticketSplit).toBe('md');` at :164; **structural:** the page's selector `has-[[data-ticket-split=lg]]` matches only the first | PASS |
| D07 | 2: below 1024 px a ticket with a poster stacks | :154 `toBe('lg')`; **structural:** the `lg` arm of `ticket-stacked` is `@media (width < 64rem)` at tokens.css:430 | PASS |
| D08 | 2: a ticket without a poster keeps its 768 px breakpoint | :164 `toBe('md')` | PASS |
| D09 | 3: the top of the date band shows above the action bar, its day whole | browser layout at a height | routed to /visual-validation |
| D10 | 3 (amended): the cap is the small height less 200 px and less `max(28px, safe area)` | :139, `expect(poster.className).toContain('ticket-stacked:max-h-[calc(100svh-200px-max(28px,env(safe-area-inset-bottom)))]',` at :150-152 | PASS |
| D11 | 4: nothing is cropped | browser layout | routed to /visual-validation |
| D12 | 4 (amended): a ticket without a poster changes only as bullet 7 says | box comparison against the base at each width | routed to /visual-validation |
| D13 | 5 (amended): while the poster loads, its part keeps the A4 proportions | :139, `expect(poster.className).toContain('aspect-[auto_210/297]');` at :147, before `fireEvent.load(poster)` at :148 | PASS |
| D14 | 5 (amended): if the poster fails to load, its part keeps the A4 proportions and the full width | **structural:** the only writer of the loaded state is `onLoad={() => setLoadedPosterUrl(concert.posterUrl)}` at ConcertTicket.tsx:266; no `onError` exists, so a failed load stays in `loading` with `ticket-stacked:w-full` and the aspect class | PASS |
| D15 | 5 (amended): a stacked ticket keeps the full width until the poster has loaded | :139, `expect(ticket?.className).toContain('ticket-stacked:w-full');` at :146 | PASS |
| D16 | 5 (amended): then takes the poster's width | :139, after `fireEvent.load(poster);` at :148, `expect(ticket?.className).toContain('ticket-stacked:w-fit');` at :155. Covers the first load only; the refetch case is A07 | PASS |
| D17 | 6: at 375 px the page does not scroll sideways | browser layout | routed to /visual-validation |
| D18 | 7 (amended): a ticket without a poster keeps its 32 px venue until 1024 px | :159, `expect(venue.className).toContain('ticket-split:lg:text-ticket-venue-giant');` at :165 | PASS |
| D19 | 7 (amended): "Punk Paradise" no longer runs past the border from 768 to 1023 px | browser layout at a width | routed to /visual-validation |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Does the diff write to a database or keep state across requests? | `git diff 8ee0e1b9...HEAD --name-status` lists no `api/`, `domain/`, service, repository or controller file. The one new piece of state is a component's `useState` (ConcertTicket.tsx:246), per mounted ticket in one browser. No module-level variable is added | PASS |

## Blocking findings

- A07 — after a refetch hands the ticket a newly signed `posterUrl`, a stacked ticket snaps back to full width and stretches the already-drawn poster (339×439, ratio 0.772 against 0.704, at 375×667) until the new URL downloads. Keying the loaded state on the URL causes it. A fix that keeps the poster's width once any poster of this ticket has loaded, with a test that rerenders with a second `posterUrl` after `fireEvent.load` and asserts `ticket-stacked:w-fit` stays, would close it.

## Non-blocking findings

- B14 — the test at ConcertsLandingPage.test.tsx:139 now holds the loading behaviour under a name that does not mention it.

## Notes

- Spec bullet 5 asks for both "keeps the A4 proportions" and "keeps the full width" while the poster loads or fails. Where the cap binds they cannot both hold. Measured on a 404 poster: at 375×667 the part is 339×439, ratio 0.772. At 393×852 it is 357×504.9, ratio 0.707, which is A4. The code keeps the full width and gives up the proportions. Is that the intended order of the two claims?
- Does the operator want the poster's download to show at all on a return to the tab? Even with A07 fixed, the newly signed URL downloads the same poster again at every refetch, because the browser cache keys on the full URL. This is a question, since nothing on screen is wrong once the ticket keeps its width.

## Verdict: FAIL
