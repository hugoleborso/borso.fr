# Technical validation — One logging for every application

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1)
- Branch: claude/quirky-darwin-wbesov
- Base: 73d221e32fc58bd37da9c715f8e670b765397039
- Run at: 2026-12-29T22:00:00Z
- Round: 2
- Reviewed: 6461a2cfb11c70fb9199c4fcc1dac63823bdb7e7
- Touched workspaces: root tooling (`scripts/quality/`)

This is round 2 of `technical-validation-2026-12-29-2200.md`, a round 1 that failed. It reads `d59f973851bea605a4ad6d3605e23f22aeb0392e..HEAD`, the one commit `6461a2cfb`. Every row outside this diff stands in the earlier reports. The follow test of Last Loop Lepin in the same commit belongs to `../../sends-that-carry-their-subject/` and has no row here.

No commit message dismisses a finding. 0 use cases routed to /visual-validation; out of scope for this report.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Behaviour 7 | "unless it is a table that imports from its own application, where the same words name another file" | scripts/quality/repeated-module.core.ts:16 | `/(?:^import\|\bfrom) ['"](?:\.\|@(?:api\|domain\|site)?\/)/mu`. The `paths` of each `apps/*/tsconfig.json` declare `@site/`, `@api/` and `@domain/`, with `@/` in place of `@site/` in Borsouvertures, and the pattern knows them all. Run with the real gate in a scratch repository, on staged copies: tables importing from `@/`, `@site/`, `@api/`, `@domain/`, `../` and `./` exit 0, and so does the real `opening-recognition.utils.ts` of Borsouvertures. Tables importing from `i18next`, `@borso/shared/x` and `@sentry/react` exit 1. With the old pattern put back, the `@/`, `@site/` and `@api/` copies and the real file exit 1 | PASS |
| A02 | The ADR of the shared package, *Consequences*, amended | "A file of types, a table that imports from its own application, and a tool's configuration at the root of an application may stay identical" | scripts/quality/repeated-module.core.ts:13, :25-28 | `return DECLARES_DATA.test(text) && !IMPORTS_ITS_APPLICATION.test(text);`. The ADR now agrees with behaviour 7, which answers the first note of the 2200 report | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A01 (blocking), a copied table importing through `@site/`, `@api/` or `@/` was refused | `6461a2cfb` scripts/quality/repeated-module.core.ts:16 (A01) | PASS |
| R02 | D03 (blocking), no test held those three aliases | `6461a2cfb` scripts/quality/repeated-module.core.test.ts:95-109 (D01) | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist | `scripts/quality/repeated-module.core.ts` and its test read in full. For this spec the range changes no source file under `apps/` or `infra/` | No finding | PASS |
| B02 | Type assertions limited to `as const` and `as unknown`, no `any` | `grep -nwE "any\|as"` on `repeated-module.core.ts`, the added test cases read | One hit, the text of the refusal message | PASS |
| B03 | Lint and types | `pnpm exec oxlint scripts/quality`, `pnpm run typecheck:tooling` | exit 0, 0 | PASS |

## C. Tests pass

`scripts/pre-push-passed.sh d59f973851bea605a4ad6d3605e23f22aeb0392e` printed nothing and exited 1, so the tests ran here.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | root tooling | `pnpm exec vitest run --changed d59f973851bea605a4ad6d3605e23f22aeb0392e --reporter=verbose`: 1 file, `repeated-module.core.test.ts`, 24 tests | 0 | PASS |
| C02 | root tooling | `pnpm exec vitest run scripts/quality scripts/hooks/shell-command.core.test.ts --reporter=verbose`: 17 files, 371 tests, `check-repeated-modules.test.ts` among them | 0 | PASS |
| C03 | root tooling | `check-repeated-modules.ts --added-since=origin/main`, `check-dantotsu-front-matter.ts`, `check-doc-links.ts` | 0 | PASS |
| C04 | e2e | not run: no api/ or domain/ file changed | n/a | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 7. A copied table that imports from its own application by `@site/`, `@api/` or `@/` is accepted | `passes, because it imports its application through an alias, the repeated file …`, the cases at scripts/quality/repeated-module.core.test.ts:95-109, held by `toHaveLength(count)` with a count of 0. Run with `api`, then `site`, then the bare `@/` taken out of the pattern: the matching case alone fails each time | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Does the diff write to a database or keep state? | `git log --stat d59f97385..HEAD` lists one site test, one quality script with its test, and documents. No `*.service.ts`, `*.repository.ts` or `*.controller.ts` | PASS |

## Blocking findings

- none

## Non-blocking findings

- none

## Notes

- `validation/covering-tests.md` was not changed by this commit. The 2200 report asked whether to delete it, because it names `scripts/check-app-registration.test.ts`, which still does not exist. The question stays open.

## Verdict: PASS
