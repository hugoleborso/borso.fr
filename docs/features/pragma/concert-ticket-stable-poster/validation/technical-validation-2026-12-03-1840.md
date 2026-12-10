# Technical validation — The concert ticket keeps one size while a phone scrolls

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: [`../plan/plan.md`](../plan/plan.md) (absent)
- Branch: claude/sharp-faraday-kizueb
- Base: ff13db86ac79730d38f42d5cac24a5837ab32d94
- Run at: 2026-12-03T18:41:29Z
- Round: 1
- Reviewed: 8f8e42a0cdcd01528439025d6704db7f0fd9a74a
- Touched workspaces: @borso-app/pragma

The spec is in the short form (*Cause*, *What a fan sees*, *Out of scope*). Categories A and D are built from the four bullets of *What a fan sees*. The two *Out of scope* bullets are deferrals and get no row. HEAD moved to `1e16d7a4c` during the review. That commit touches only `docs/kaizen` and `docs/features` (`git diff --name-only 8f8e42a0c HEAD -- . ':!docs/features' ':!docs/kaizen'` printed nothing), so tests ran in the working tree. No merge commit sits above the base.

4 use cases routed to /visual-validation; out of scope for this report.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A00 | Plan | plan absent; files taken from the diff | — | `git diff --name-status` lists `ConcertTicket.tsx`, `ConcertsLandingPage.test.tsx`, the spec | UNVERIFIABLE (non-blocking) |
| A01 | What a fan sees 1 | Below 768 px the poster cap uses `svh` | apps/pragma/site/src/components/organisms/ConcertTicket.tsx:52-55 | `withPrize: 'max-md:max-h-[calc(100svh-365px-max(28px,env(safe-area-inset-bottom)))]',` / `withoutPrize: 'max-md:max-h-[calc(100svh-275px-max(28px,env(safe-area-inset-bottom)))]',` | PASS |
| A02 | What a fan sees 2 | Offsets 365 px with a prize, 275 px without, and the safe-area term kept | ConcertTicket.tsx:53-54, 236 | Only `100dvh` became `100svh` in the diff. Selection unchanged: `POSTER_FIT_CLASS[concert.prize === null ? 'withoutPrize' : 'withPrize']` | PASS |
| A03 | What a fan sees 3 | From 768 px nothing changes, the cap is `max-md:` only | ConcertTicket.tsx:53-54 | Both values open with `max-md:`. No `md:` class changed in the diff. The app's CSS overrides no breakpoint (`grep -rn breakpoint apps/pragma/site/src --include=*.css` printed nothing), so `max-md` is below 768 px | PASS |
| A04 | What a fan sees 4 | At 375 px the page does not scroll sideways | ConcertTicket.tsx (whole diff) | The diff changes only the two `max-h` values. It adds no width, padding or margin class | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware apps/pragma/site/src/components/organisms/ConcertTicket.tsx apps/pragma/site/src/routes/concerts/ConcertsLandingPage.test.tsx` | exit 0, no output | PASS |
| B02 | No abbreviations or one-letter locals | read in full | The diff adds no identifier. Only two string values changed | PASS |
| B03 | Magic numbers and strings are named constants | read in full | The `365px` and `275px` offsets live in the named record `POSTER_FIT_CLASS` (ConcertTicket.tsx:52) | PASS |
| B04 | Assertions limited to `as const` / `as unknown`, no `any` | `grep -nP '\bany\b\|\bas [A-Z]' ConcertTicket.tsx` | none found. `} as const;` at :55 is the only assertion | PASS |
| B05 | `noUncheckedIndexedAccess` | read in full | No array access added. `POSTER_FIT_CLASS[...]` at :236 indexes a record by a literal union | PASS |
| B06 | `useEffect` is a smell | `grep -nE '\buseEffect\(' ConcertTicket.tsx` | none found | PASS |
| B07 | Standards checklist, 08-styling: "a set of more than two visual variants goes through `cva` or a lookup record" | read in full | Two variants, held by the lookup record `POSTER_FIT_CLASS` at ConcertTicket.tsx:52 | PASS |
| B08 | Standards checklist, 01-naming: "a comment documents something the code cannot say" | read in full | The diff adds no comment | PASS |
| B09 | Standards checklist, 10-testing: "a test name states the behaviour and the condition" | read the changed test | `it('caps the poster on a phone to the screen the ticket and the button leave, tighter with a prize', …)` at ConcertsLandingPage.test.tsx:137 states the behaviour and both conditions (phone, prize) | PASS |
| B10 | Standards checklist, 05-frontend: "every screen holds together at 375 pixels" | browser check | Routed to /visual-validation with D06 | PASS (routed to /visual-validation) |
| B11 | Remaining `reviewer` bullets (VOCABULARY/INVARIANTS, verb table, repositories, transactions, i18n keys, rate limits, Zod parsing, effects, disable comments, pre-commit checks) | read the diff against each | The diff touches none of these subjects. No `VOCABULARY.md` or `INVARIANTS.md` changed | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma exec vitest run --project core --changed $(git rev-parse ff13db86a…) --coverage --reporter=verbose` | 0. 3 files, 41 tests passed, including `site/src/routes/concerts/ConcertsLandingPage.test.tsx > … > caps the poster on a phone to the screen the ticket and the button leave, tighter with a prize` | PASS |
| C02 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:e2e --changed $(git rev-parse ff13db86a…) --reporter=verbose` | 0. "No test files found". The diff changes no `api/` file, so no back-e2e test is affected | PASS |
| C03 | @borso-app/pragma | Mutation of gated files | No `.core`, `.utils` or `.adapter` file changed. `scripts/mutate-changed.sh` not required | PASS |
| C04 | @borso-app/pragma | Every `*.utils.ts` has a sibling `*.utils.test.ts` | Loop over `git ls-files '*.utils.ts'` in apps/pragma: 62 files, none missing a test | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 1a. Below 768 px the cap uses the small viewport height (`svh`) | `it('caps the poster on a phone to the screen the ticket and the button leave, tighter with a prize')` at apps/pragma/site/src/routes/concerts/ConcertsLandingPage.test.tsx:137. Fails if `dvh` comes back: `expect(cappedWithPrize).toContain('max-md:max-h-[calc(100svh-365px-');` (:149) and `expect(cappedWithoutPrize).toContain('max-md:max-h-[calc(100svh-275px-');` (:150) | PASS |
| D02 | 1b. Scrolling no longer resizes the poster, the ticket stays under the finger | Browser runtime (toolbar motion in Safari) | routed to /visual-validation |
| D03 | 2a. The cap keeps its offsets, 365 px with a prize, 275 px without | Same test, :149 and :150 assert `365px` on the prize render and `275px` on the `prize: null` render | PASS |
| D04 | 2b. The cap keeps the safe-area term | (none found). The assertions at ConcertsLandingPage.test.tsx:149-150 stop at `…365px-` and `…275px-`. Measured: with `withPrize` changed to `'max-md:max-h-[calc(100svh-365px-0px)]'`, the test still passed (`Tests 1 passed | 17 skipped`). The cap would then ignore the safe-area inset the action bar pads by (ConcertTicket.tsx:48), so on a phone with a home indicator the poster could reach under the bar (inferred, not run in a browser) | FAIL (blocking) |
| D05 | 2c. Toolbar expanded gives the same size as before; collapsed no longer grows | Browser runtime (rendered size against toolbar state) | routed to /visual-validation |
| D06 | 3a. The cap is `max-md:` only | Same test, :149-150 assert the `max-md:` prefix, which fails if the variant is dropped | PASS |
| D07 | 3b. From 768 px nothing changes | Browser runtime (layout at a width) | routed to /visual-validation |
| D08 | 4. At 375 px the page does not scroll sideways | Browser runtime (layout at a width) | routed to /visual-validation |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Does the diff write to a database or keep state? | `git diff ff13db86a...HEAD -- '*.service.ts' '*.repository.ts' '*.controller.ts'` printed nothing. The diff changes two class strings in a presentational organism and one test | PASS |

## Blocking findings

- D04: no test asserts the safe-area term the spec says the cap keeps. Dropping it to `0px` passes the suite (measured). One-line fix: assert the whole class value, for example `toContain('max-md:max-h-[calc(100svh-365px-max(28px,env(safe-area-inset-bottom)))]')`, and the same for 275 px.

## Non-blocking findings

- A00: plan absent, files taken from the diff.

## Notes

- A00 is UNVERIFIABLE by design of the short-form flow and does not block.
- Other phone-sized rules in pragma still use `dvh` (`sheet.variants.ts:13-15`, `AppShell.tsx:47-48`, `SceneStage.tsx:23`, `OpeningScreen.tsx:19`). Do any of them resize visible content when Safari's toolbar moves, the same way the poster did? The spec scopes this change to the concert ticket, so this is a question, not a finding.

## Verdict: FAIL
