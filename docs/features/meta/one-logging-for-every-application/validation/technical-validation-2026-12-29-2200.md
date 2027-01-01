# Technical validation — One logging for every application

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1)
- Branch: claude/quirky-darwin-wbesov
- Base: 73d221e32fc58bd37da9c715f8e670b765397039
- Run at: 2026-12-29T21:53:00Z
- Round: 1
- Reviewed: d59f973851bea605a4ad6d3605e23f22aeb0392e
- Touched workspaces: the root tooling (`scripts/quality/`) for this spec. `packages/shared` does not change in this range.

This is round 1 on the revision made since `technical-validation-2026-12-29-2145.md`, which was a round 2 that said FAIL. The range holds two commits, `0258216d4` and `d59f97385`.
For this spec they change one line of `scripts/quality/repeated-module.core.ts`, its tests, behaviour 7 and the dantotsu. The rows of the other behaviours stand in the two earlier reports and are left out.
The follows of Last Loop, the proposals test of Talos, the merge hook, the shell parser and the wiring survivors belong to other specs of the branch and have no row.
No commit message in the range dismisses a finding.
0 use cases routed to /visual-validation; out of scope for this report.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Behaviour 7, as amended | « unless it is a table that imports from its own application, where the same words name another file » | scripts/quality/repeated-module.core.ts:16 | `const IMPORTS_ITS_APPLICATION = /(?:^import\|\bfrom) ['"](?:\.\|@domain\/)/mu;`. The pattern knows a relative path and `@domain/`. It misses the other aliases of an application's own files, `@site/*` and `@api/*`, and `@/*` in Borsouvertures (`apps/*/tsconfig.json:18-19`). Failing case, run in a scratch repository: `apps/borsouvertures/site/src/training/openings/opening-recognition.utils.ts`, a real table whose one import is `import type { LocalizedText } from '@/training/training-card.types';`, copied to the same path of `apps/ninth` and staged. The spec accepts it. The check prints `is identical to … Move it to packages/shared` and exits 1, staged and with `--added-since=main`. A table importing from `@site/lib/a` or `@api/a.schema` is refused too. Introduced: this branch. Fix size: one line, plus test cases | FAIL (blocking) |
| A02 | Behaviour 7 | A table that imports only from a package is refused | scripts/quality/repeated-module.core.ts:27 | `return DECLARES_DATA.test(text) && !IMPORTS_ITS_APPLICATION.test(text);`. In a scratch repository, a table importing from `i18next` and one importing from `@borso/shared/x` each exit 1 | PASS |
| A03 | Behaviour 7 | `--list` prints the copies that exist | scripts/quality/check-repeated-modules.ts:21 | `if (process.argv.includes(LIST_FLAG)) {`. Run on this tree, it prints the copies | PASS |

## Findings of the previous report

| # | Previous row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A01 of 2145, a copied table passes as soon as it imports from a package | `d59f97385` scripts/quality/repeated-module.core.ts:16. The case is replayed with an `i18next` import, and the check exits 1. The new pattern refuses too much, which is A01 above | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist, every `reviewer` bullet | `scripts/quality/repeated-module.core.ts` read in full. It is the only source file this spec changes in the range | Names, comments and the `.core.ts` suffix follow the bullets | PASS |
| B02 | Standards checklist, 10: "a test name states the behaviour and the condition" | `scripts/quality/repeated-module.core.test.ts` read in full | The title the last report named now reads `refuses a file copied from the API of an application to its site`, at line 59 | PASS |
| B03 | Type assertions limited to `as const` and `as unknown`, no `any` | `grep -nw any` and `grep -nE "\bas [A-Za-z]"` on both files | Matches only in the text of the refusal message | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | last-loop-lepin and talos, core, and the root tooling | `scripts/pre-push-passed.sh 73d221e32fc58bd37da9c715f8e670b765397039` prints `typecheck-last-loop-lepin typecheck-talos knip architecture-externals oxlint tests-last-loop-lepin tests-talos commitlint tooling` | 0 | PASS |
| C02 | root tooling, the tests of this spec | `pnpm exec vitest run scripts/quality/check-repeated-modules.test.ts scripts/quality/repeated-module.core.test.ts --reporter=verbose` (2 files, 27 tests) | 0 | PASS |
| C03 | the check on this branch | `pnpm exec tsx scripts/quality/check-repeated-modules.ts --added-since=origin/main` | 0 | PASS |
| C04 | @borso/shared | not run: no file of `packages/shared` changed in the range | - | PASS |
| C05 | e2e | not run: no api/ or domain/ file changed | - | PASS |
| C06 | Every `*.utils.ts` has its test | `find` over `apps/` and `packages/shared` finds none without its sibling test | 0 | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 7. A copied table that imports from a package is refused | `refuses, though it is a table that imports from a package, the repeated file …`, the case at scripts/quality/repeated-module.core.test.ts:88, held by `toHaveLength(count)` with a count of 1. Red probe: with the old pattern `/^import /mu` it fails | PASS |
| D02 | 7. A copied table that imports from its own application, by a relative path or `@domain/`, is accepted | `passes the repeated file …` on `from '../a'` and `from '@domain/a.core'`, the cases at repeated-module.core.test.ts:93 and :94, held by `toHaveLength(count)` with a count of 0. Red probe: without `@domain/` in the pattern the second fails | PASS |
| D03 | 7. The same, by `@site/`, `@api/` or `@/` | (none found). A test on `import { A } from '@site/lib/a';` with a count of 0 would fail today, as A01 shows | FAIL (blocking) |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Does the diff write to a database or keep state? | `git diff --name-only 73d221e32fc58bd37da9c715f8e670b765397039...HEAD -- packages infra pnpm-lock.yaml "apps/*/api" "apps/*/domain"` prints nothing. The changed script reads the git index and keeps no state | PASS |

## Blocking findings

- A01 — The check refuses a copied table that imports from its own application through `@site/`, `@api/` or `@/`, which behaviour 7 accepts.
- D03 — No test holds the exemption for those three aliases. It is the same defect as A01, and one fix closes both.

## Non-blocking findings

- none

## Notes

- `docs/adr/2026-12-29T1811-common-code-is-imported-from-the-shared-package.md` still says « A file with no function or class […] may stay identical ». Behaviour 7 refuses a table of values. Should the ADR say so?
- `validation/covering-tests.md` still sends behaviours 2 and 10 to `scripts/check-app-registration.test.ts`, which does not exist. The last report asked whether to delete the table, and it is unchanged.

## Verdict: FAIL
