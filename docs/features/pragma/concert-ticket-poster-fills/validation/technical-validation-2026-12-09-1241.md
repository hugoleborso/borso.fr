# Technical validation — The concert poster fills its part of the ticket

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (a Tier 1 change, no plan by design)
- Branch: claude/brave-gauss-zk8kox
- Base: 8ee0e1b997a70524874ef167c71d79f9bf5e54e0
- Run at: 2026-12-09T12:43:15Z
- Round: 2
- Reviewed: e8342197606029c6d2eaf602c8ea79d184577389
- Touched workspaces: @borso-app/pragma

Round 2 reads `git diff 8d00aed27a32e2978404cd63f31c95af72d0d4d4..HEAD`. It holds one code commit (`e8342197`) and one docs commit (`4ae3c583`, the round-1 report). The code commit changes `ConcertTicket.tsx`, `ConcertsLandingPage.test.tsx` and `INVARIANTS.md`, and amends spec bullets 3 and 5. HEAD did not move during the review. Tests ran in the working tree at that SHA.

The fix commit carries new scope beyond A07 and B14. It answers visual row 17 with a loading frame as wide as an A4 poster at the cap, and it raises the cap's offset from 200 px to 232 px from 768 px. No new file was added. Categories A and D therefore get rows for the amended claims of bullets 3 and 5 only. Round 1 already read every other line, so this round raises no non-blocking finding on it.

4 use cases routed to /visual-validation; out of scope for this report. They are the day showing whole above the button, the 94 px above the ticket from 768 px, the frame looking A4 on screen at each width, and the poster staying undistorted after a refetch.

The site was built into the scratchpad to check that the new arbitrary classes compile. The build is deleted. The built CSS nests `md:ticket-stacked:w-[min(…232px…)]` under `@layer utilities` › `@media (min-width:48rem)` › `@media not all and (min-width:48rem)` (the `md` arm of `ticket-stacked`) and under `@media not all and (min-width:64rem)` (the `lg` arm), and nests `max-md:` under `@media not all and (min-width:48rem)`. The two arms never apply together.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | What a fan sees 3 (amended) | The cap is the small height less `max(28px, safe area)`, and less 200 px on a phone or 232 px from 768 px | apps/pragma/site/src/components/organisms/ConcertTicket.tsx:69-70 | `'max-md:ticket-stacked:max-h-[calc(100svh-200px-max(28px,env(safe-area-inset-bottom)))] ' +` / `'md:ticket-stacked:max-h-[calc(100svh-232px-max(28px,env(safe-area-inset-bottom)))] ' +` | PASS |
| A02 | What a fan sees 5 (amended) | While the poster loads or fails, its part is an A4 frame | ConcertTicket.tsx:62-63, 68 | `poster: 'ticket-stacked:w-full',` in the `loading` state, and `'block aspect-[auto_210/297] max-w-full ticket-stacked:h-auto '`. With no loaded image the `auto` falls back to 210/297 | PASS |
| A03 | What a fan sees 5 (amended) | On a stacked ticket the frame is as wide as an A4 poster at the cap, or the full width when that is narrower | ConcertTicket.tsx:60-61, 38 | `'max-md:ticket-stacked:w-[min(100%,calc((100svh-200px-max(28px,env(safe-area-inset-bottom)))*210/297+4px))] ' +` and the same with `232px` under `md:`. The `+4px` is the ticket's `border-2` (`TICKET_CLASS = 'rounded-lg border-2 border-ink …'`, :38), so the poster inside is `cap × 210/297` wide and, at A4, exactly the cap high. Each arm uses the same offset as the cap of A01 | PASS |
| A04 | What a fan sees 5 (amended) | Once a poster has loaded, the ticket keeps the poster's width, even when a refetch gives it a newly signed URL | ConcertTicket.tsx:252-253, 271; apps/pragma/site/src/routes/concerts/ConcertsLandingPage.tsx:38 | `const [isPosterLoaded, setPosterLoaded] = useState(false);`, `STACKED_WIDTH_CLASS[isPosterLoaded ? 'loaded' : 'loading']`, `onLoad={() => setPosterLoaded(true)}`. The state no longer depends on the URL. A different concert remounts the ticket (`<ConcertSignUpCard key={nextConcert.sessionId} …>`), so the flag does not leak from one concert to the next | PASS |

## Round-1 findings

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A07 (blocking): a refetch that re-signs `posterUrl` snapped a stacked ticket back to full width and stretched the drawn poster | `e8342197` ConcertTicket.tsx:252-253, 271. The loaded state is a boolean set by `load`, no longer keyed on the URL. Held by `it('keeps the poster width when a refetch signs the poster URL again')` at ConcertsLandingPage.test.tsx:167, which loads `?signature=1`, refetches to `?signature=2` without firing `load` again, and asserts `expect(refetchedPoster.closest('article')?.className).toContain('ticket-stacked:w-fit');` at :185. Against the round-1 code that assertion fails, because `'…signature=1' === '…signature=2'` is false and the ticket would carry the `loading` width | PASS |
| R02 | B14 (non-blocking), dismissed as fixed in the `e8342197` message ("B14: the test name now says it covers the loading frame.") | `e8342197` ConcertsLandingPage.test.tsx:139 `it('keeps an A4 frame while the poster loads, then sizes the poster part to the poster'`, and the `Held by:` at INVARIANTS.md:78 carries the new name word for word. The claim holds | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware apps/pragma/site/src/components/organisms/ConcertTicket.tsx apps/pragma/site/src/routes/concerts/ConcertsLandingPage.test.tsx` | exit 0, no output | PASS |
| B02 | Formatting | `pnpm exec oxfmt --check` on the same files | "All matched files use the correct format.", exit 0 | PASS |
| B03 | Names carry intent; a boolean name is not negated (01-naming) | read the diff | `isPosterLoaded`, `setPosterLoaded`; positive, no abbreviation | PASS |
| B04 | Type assertions only `as const` / `as unknown`, no `any`, no `useEffect` | `grep -nP '\bany\b\|\bas (?!const\|unknown)\w\|useEffect\('` on ConcertTicket.tsx | none found | PASS |
| B05 | 08-styling: a size in the page's flow is built on `svh`, never `dvh` | diff | both new widths and both caps use `100svh` (:60-61, :69-70) | PASS |
| B06 | 01-naming: "an invariant promising behaviour carries a `Held by:` line" | apps/pragma/site/src/routes/concerts/INVARIANTS.md:14-15, 66-90 | The new promise `Once loaded, a refetch that signs the poster's URL again keeps that width.` (:14-15) has no `Held by:` line. Its test, `keeps the poster width when a refetch signs the poster URL again` (ConcertsLandingPage.test.tsx:167), is listed nowhere in the file. Introduced: this branch; Fix size: one line | FAIL (non-blocking) |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma exec vitest run --project core --changed 8d00aed27a32e2978404cd63f31c95af72d0d4d4 --coverage --reporter=verbose` | 0 | PASS. 3 files, 44 tests: the feature's own `site/src/routes/concerts/ConcertsLandingPage.test.tsx` (21, among them both poster tests), `site/src/lib/design-tokens.utils.test.ts` (21), `site/src/App.test.tsx` (2) |
| C02 | @borso-app/pragma | `test:e2e --changed` | not run | not run: no api/ or domain/ file changed |
| C03 | @borso-app/pragma | `scripts/mutate-changed.sh` | not run | not run: no `.core`, `.utils` or `.adapter` file or test changed |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 3 (amended): the cap on a phone is the small height less 200 px and less `max(28px, safe area)` | `it('keeps an A4 frame while the poster loads, then sizes the poster part to the poster')` at ConcertsLandingPage.test.tsx:139, `'max-md:ticket-stacked:max-h-[calc(100svh-200px-max(28px,env(safe-area-inset-bottom)))]'` asserted at :155-157 | PASS |
| D02 | 3 (amended): from 768 px the cap uses 232 px | same test, `'md:ticket-stacked:max-h-[calc(100svh-232px-max(28px,env(safe-area-inset-bottom)))]'` asserted at :158-160 | PASS |
| D03 | 3 (amended): the day of the date band shows whole above the button, with 94 px above the ticket from 768 px | browser layout at a height | routed to /visual-validation |
| D04 | 5 (amended): while the poster loads, its part is an A4 frame | :139, `expect(poster.className).toContain('aspect-[auto_210/297]');` at :150 and `toContain('ticket-stacked:w-full')` at :151, before `fireEvent.load(poster)` at :152 | PASS |
| D05 | 5 (amended): if it fails to load, its part stays an A4 frame | **structural:** the only writer of the flag is `onLoad={() => setPosterLoaded(true)}` at ConcertTicket.tsx:271; no `onError` exists, so a failed load stays in `loading` | PASS |
| D06 | 5 (amended): on a phone, the frame is as wide as an A4 poster at the cap, or the full width when narrower | :139, `'max-md:ticket-stacked:w-[min(100%,calc((100svh-200px-max(28px,env(safe-area-inset-bottom)))*210/297+4px))]'` asserted at :146-148 | PASS |
| D07 | 5 (amended): from 768 px, the frame is as wide as an A4 poster at the 232 px cap | No assertion names `md:ticket-stacked:w-[min(100%,calc((100svh-232px…` . Failing case: delete the `md:` arm at ConcertTicket.tsx:61 and every test stays green, while a stacked ticket at 800×1000 loses its frame width and its `w-full` poster has no width to fill. One `toContain` next to :147 would close it | FAIL (non-blocking) |
| D08 | 5 (amended): the frame looks A4 and matches the loaded width on screen | browser measurement | routed to /visual-validation |
| D09 | 5 (amended): once loaded, the ticket keeps the poster's width after a refetch signs a new URL | `it('keeps the poster width when a refetch signs the poster URL again')` at :167, `expect(refetchedPoster.closest('article')?.className).toContain('ticket-stacked:w-fit');` at :185, reached after `invalidateQueries` and a `waitFor` on `signature=2`, with no second `fireEvent.load` | PASS |
| D10 | 5 (amended): the drawn poster is not stretched during that refetch | browser rendering | routed to /visual-validation |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Does the diff write to a database or keep state across requests? | `git diff --name-status 8d00aed2..HEAD` lists no `api/`, `domain/`, service, repository or controller file. The one piece of state is a component's `useState(false)` (ConcertTicket.tsx:252), per mounted ticket in one browser. No module-level variable is added | PASS |

## Blocking findings

- None.

## Non-blocking findings

- B06 — the new invariant that a refetch keeps the poster's width (INVARIANTS.md:14-15) has no `Held by:` line for its test at ConcertsLandingPage.test.tsx:167.
- D07 — no test asserts the 768 px arm of the loading frame width (ConcertTicket.tsx:61); deleting it leaves the suite green.

## Notes

- Round 1's question on "A4 proportions" against "full width" is settled by the amended bullet 5, which now puts the A4 frame first and the full width only when narrower.
- The flag never resets while the ticket stays mounted. If the operator removes a concert's poster and later adds a new one while a fan keeps the page open, the new poster starts in the `loaded` widths (`w-fit`, `w-auto`) with no image drawn yet. Should that case fall back to the A4 frame, or is it rare enough to leave?
- INVARIANTS.md:15 was edited without reflowing, so it runs past the file's wrap width. Cosmetic only.

## Verdict: PASS
