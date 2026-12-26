# Technical validation — Friction inventory of PR #593

- Spec: [`../inventory.md`](../inventory.md), a kaizen sweep
- Plan: none, by design for a sweep
- Branch: claude/lessons-from-pr-593
- Base: 53bd048f92e8f3fecf52b1134680c4c2769d6468
- Run at: 2026-12-26T19:37:36Z
- Round: 1, on the revision made since [the 19:14 report](./technical-validation-2026-12-26-1914.md)
- Reviewed: d601361b99df03dcae645166fe5940111188aee9
- Touched workspaces: @borso-app/pragma, documents

This round reads one commit, `d601361b9`. The other rows of the inventory stand in the earlier reports and are left out. The ticket's behaviours are read in [`concert-ticket-poster-fills`](../../../pragma/concert-ticket-poster-fills/spec/spec.md), called the poster spec below. 2 use cases routed to /visual-validation; out of scope for this report. One browser probe ran here, for A03, because reading the classes raised a case the 19:14 visual report did not cover: a poster whose first bytes have arrived.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 48 | "the page keeps 112 px under a stacked ticket" | apps/pragma/site/src/routes/concerts/ConcertsLandingPage.tsx:42 | `md:pb-12 md:max-lg:has-[[data-ticket-split=lg]]:pb-28`. The built stylesheet holds `:has([data-ticket-split=lg]){padding-bottom:calc(var(--spacing) * 28)}`, which is more specific than `md:pb-12`. `max-lg` ends where `ticket-split` starts for a ticket with a poster (tokens.css, `width >= 64rem`). By the poster spec the bar takes 72 px plus `max(28px, safe area)`, so 112 px covers a bottom safe area up to 40 px (computed) | PASS |
| A02 | 48 | "the frame has a margin" when the poster did not load | apps/pragma/site/src/components/organisms/ConcertTicket.tsx:66 | `'aspect-[210/297]! p-4 ticket-stacked:w-full …'` in the `loading` look, which a poster that fails on the first load keeps. The box keeps its size: 298.4 x 422.0 px at 390 x 650 with and without the change (measured in the probe of A03) | PASS |
| A03 | Poster spec, *Cause* and behaviour 1 | "the poster touches every edge of its part". The feature exists because the operator "saw black bands around the poster" and asked for none | ConcertTicket.tsx:66 | The margin sits on the `loading` look, which also dresses a poster that is being downloaded, until `onLoad` (line 280). Failing case: the A4 poster with 60 % of its bytes received, at 390 x 650. The part already painted has a 16 px black band at the top, left and right, then jumps to the edges once loaded. Without the change it touches the three edges. Second case, a 1080 x 1920 poster at 1280 x 720: the picture is drawn 424 px wide in place of 337.5, so stretched in the A4 frame, because `aspect-[210/297]!` drops the `auto` that took the file's own proportions. A 1920 x 1080 one at 390 x 650 goes from its natural 298.4 x 167.8 to 298.4 x 422.0. Probe: a static page with these classes, the built stylesheet and a server that stalls the picture. Introduced: this branch. Fix size: one file, for example an `onError` look that alone carries the margin and the fixed proportions | FAIL (blocking) |
| A04 | 48 | "the frame has a margin", for a poster that replaces a loaded one | ConcertTicket.tsx:261 and 280 | Failing case: a poster loads, a member replaces it while the page is open, and the new file answers 404. `isPosterLoaded` is never set back, so the look is `loaded`, `'ticket-stacked:w-auto'`, with no margin, and the corner can still cut the icon. Read in the code, not run. Non-blocking, because it takes a replacement and a failure in one visit. Introduced: the flag is pre-existing, the claim is this branch's. Fix size: the same `onError` look as A03 | FAIL (non-blocking) |
| A05 | 05, its dantotsu (A07 of the 19:14 report) | "a row a script adds keeps its id when the column gives it. A row whose id the API draws, such as a setlist break, does not" | docs/dantotsus/the-seed-that-renamed-every-row-at-each-start.md:49 and 50 | Matches what the 19:14 report probed. `instruments.schema.ts:7` is a column that gives it, `uuid('id').primaryKey().defaultRandom()`, and the test of D01 holds it | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` over the three changed `.ts` and `.tsx` files | exit 0. `oxfmt --check` exits 0 too | PASS |
| B02 | No type assertion, no `any` | `grep -nwE 'any\|as [A-Za-z]+'` over the same files | Only `as const`, an import alias and SQL aliases | PASS |
| B03 | Types and build | `pnpm --filter @borso-app/pragma run typecheck`, then `run build` | exit 0 for both | PASS |
| B04 | Document gates | moments, negative claims, English, media, dated records, ADR numbers, spec records, named paths, coupled lists, knowledge triggers, Tailwind classes, `scripts/kaizen.sh balance` | all exit 0. Balance: added 232, removed 232 | PASS |
| B05 | Standards checklist | `ConcertTicket.tsx` and `ConcertsLandingPage.tsx` read in full against the `reviewer` bullets | No finding beyond A03 and A04 | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:core --changed 53bd048f92e8f3fecf52b1134680c4c2769d6468 --coverage --reporter=verbose` | 0 (10 files, 387 tests, among them `ConcertTicket.test.tsx`, `ConcertsLandingPage.test.tsx` and `screens-fit-safari.test.tsx`) | PASS |
| C02 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:e2e --changed 53bd048f92e8f3fecf52b1134680c4c2769d6468 --reporter=verbose` | 0 (1 file, 1 test, `test/stable-seed.test.ts`). No `api/` or `domain/` file changed, but this test did | PASS |

The commit adds or changes no `*.utils.ts`.

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | A row added after the seed keeps its id when the column gives it (D04 of the 19:14 report) | `it('gives each row the same id at every start, those a script adds after it included, and leaves the application drawing its own')` at apps/pragma/test/stable-seed.test.ts:47, line 50: `expect(await startAndListIds()).toEqual(first)`, with `createInstrument(INSTRUMENT_A_SCRIPT_ADDS)` at line 25. Probed: with the reset of the defaults put back in the helper, the test fails on one `instrument.id` | PASS |
| D02 | 48: the band's message is clear of the buttons from 768 to 1023 px | Layout at a width | routed to /visual-validation |
| D03 | 48: the icon of a poster that did not load is whole | Layout in a browser | routed to /visual-validation |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None | Does the diff write to a database or keep state? | `git diff --stat` of the commit lists no `*.service.ts`, `*.repository.ts` or `*.controller.ts`. The one write is a test calling the unchanged `createInstrument`, `await createInstrument(INSTRUMENT_A_SCRIPT_ADDS)` (stable-seed.test.ts:25) | PASS |

## Blocking findings

- A03 — While a poster downloads, the part already painted has a 16 px black band around it, and a poster that is not A4 is stretched on a wide screen. Both come from this commit.

## Non-blocking findings

- A04 — A poster that fails after another one loaded has no margin, because the ticket stays in its `loaded` look.

## Notes

- A stretched tall poster on a stacked ticket is older than this commit: at 390 x 650 the frame was already 298.4 x 422.0 while a 1080 x 1920 file downloaded.
- `ConcertsLandingPage.test.tsx` still asserts `aspect-[auto_210/297]` on the loading poster, a class the new `aspect-[210/297]!` overrides in that state. Should the assertion follow the fix of A03?
- The sizes row 48 calls measured were not measured here. They stand if the browser report of this round agrees.

## Verdict: FAIL
