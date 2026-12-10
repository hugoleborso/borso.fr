# Technical validation — The concert ticket keeps one size while a phone scrolls

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: [`../plan/plan.md`](../plan/plan.md) (absent)
- Branch: claude/sharp-faraday-kizueb
- Base: ff13db86ac79730d38f42d5cac24a5837ab32d94
- Run at: 2026-12-03T18:43:07Z
- Round: 2
- Reviewed: 2a596c7a88c42f870b6e19d9711e3e01ff0439f3
- Touched workspaces: @borso-app/pragma

Round 2 reviews `git diff 8f8e42a0cdcd01528439025d6704db7f0fd9a74a..2a596c7a8`. It changes one application file, `apps/pragma/site/src/routes/concerts/ConcertsLandingPage.test.tsx`, plus the round-1 report and the kaizen log. The fix commits carry no new scope, so categories A and D get no new rows beyond the re-check. No commit message after the round-1 SHA dismisses a finding. HEAD moved to `ecf0bc399` during the review. That commit touches only `docs/kaizen` and `docs/features` (`git diff --name-only 2a596c7a8 HEAD -- . ':!docs/features' ':!docs/kaizen'` printed nothing), so tests ran in the working tree. No merge commit sits above the round-1 SHA.

4 use cases routed to /visual-validation; out of scope for this report.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A00 | Plan | plan absent; files taken from the diff | — | Carried from round 1. No plan file exists under `plan/` | UNVERIFIABLE (non-blocking) |

The fix diff changes no source file, so the round-1 rows A01 to A04 stand unchanged.

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | D04: no test asserts the safe-area term of the poster cap | `2a596c7a8` apps/pragma/site/src/routes/concerts/ConcertsLandingPage.test.tsx:149-154. `expect(cappedWithPrize).toContain('max-md:max-h-[calc(100svh-365px-max(28px,env(safe-area-inset-bottom)))]');` and the same for `275px` on the `prize: null` render. Measured: with `withPrize` set back to `'max-md:max-h-[calc(100svh-365px-0px)]'` in ConcertTicket.tsx:53, the test fails (`AssertionError: expected 'block h-auto w-full object-contain ma…' to contain 'max-md:max-h-[calc(100svh-365px-max(2…'`, `Tests 1 failed / 17 skipped`). The source was restored afterwards | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware apps/pragma/site/src/routes/concerts/ConcertsLandingPage.test.tsx` | exit 0, no output | PASS |
| B02 | No abbreviations, `any` or unguarded array access in the changed lines | read the diff | The diff only widens two string literals in existing `expect` calls. It adds no identifier, assertion or index | PASS |
| B03 | Standards checklist | read the diff | The changed file is a test, outside the checklist's scope. No source file, `VOCABULARY.md` or `INVARIANTS.md` changed | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma exec vitest run --project core --changed $(git rev-parse 8f8e42a0c…) --coverage --reporter=verbose` | 0. 1 file, 18 tests passed, naming `site/src/routes/concerts/ConcertsLandingPage.test.tsx` | PASS |
| C02 | @borso-app/pragma | e2e | not run: no api/ or domain/ file changed | PASS |
| C03 | @borso-app/pragma | Mutation of gated files | No `.core`, `.utils` or `.adapter` file changed since the round-1 SHA | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 2b. The cap keeps the safe-area term (round-1 D04) | `it('caps the poster on a phone to the screen the ticket and the button leave, tighter with a prize')` at ConcertsLandingPage.test.tsx:137. Fails if the term is dropped: `'max-md:max-h-[calc(100svh-365px-max(28px,env(safe-area-inset-bottom)))]'` (:150) and `'max-md:max-h-[calc(100svh-275px-max(28px,env(safe-area-inset-bottom)))]'` (:153). Mutant measured failing, see R01 | PASS |

Round-1 rows D01, D03 and D06 stand. D02, D05, D07 and D08 stay routed to /visual-validation.

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Does the diff write to a database or keep state? | `git diff 8f8e42a0c..2a596c7a8 --name-only` lists one test file and two documents. No `.service.ts`, `.repository.ts` or `.controller.ts` changed | PASS |

## Blocking findings

- none

## Non-blocking findings

- A00: plan absent, files taken from the diff.

## Notes

- A00 is UNVERIFIABLE by design of the short-form flow and does not block.
- The round-1 question stands: other phone-sized rules in pragma still use `dvh` (`sheet.variants.ts:13-15`, `AppShell.tsx:47-48`, `SceneStage.tsx:23`, `OpeningScreen.tsx:19`). Do any of them resize visible content when Safari's toolbar moves?

## Verdict: PASS_EXCEPT_UNVERIFIABLE
