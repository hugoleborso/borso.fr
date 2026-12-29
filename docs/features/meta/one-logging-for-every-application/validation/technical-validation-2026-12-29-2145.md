# Technical validation — One logging for every application

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1)
- Branch: claude/quirky-darwin-wbesov
- Base: 58dec01fcf8205155ccf5836c61ff30b431e70f3
- Run at: 2026-12-29T21:45:00Z
- Round: 2
- Reviewed: 73d221e32fc58bd37da9c715f8e670b765397039
- Touched workspaces: @borso/shared, @borso-app/last-loop-lepin, @borso-app/mois-des-darons, @borso-app/pragma, @borso-app/talos (one test), the root tooling (`scripts/`)

This round reads `4ea5ca4fc2f40a0d3e0918384de1032ed9f1c628..HEAD`. The rows of behaviours 1 to 6, 8 and 9 stand in `technical-validation-2026-12-29-2012.md` and are not repeated.
The fix commits carry new scope, walked in categories A and D: behaviour 11 (Last Loop's site), the amended behaviour 7 (a table of values), and `redirect-uri.core.ts` and `token-hash.utils.ts` moved to `packages/shared`.
The other commits of the range (follows of Last Loop, proposals of Talos, hooks, wiring survivors, Stryker patches) belong to other specs of the branch and have no row. The changes to the other gates of `scripts/gates/` serve `defects-found-before-the-review`. They were read and run here (C06, C07), and not graded against that spec.
No commit message after the reviewed SHA dismisses a round-1 finding.
0 use cases routed to /visual-validation.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Behaviour 7, as amended | « A new application file with a function, a class or a table of values, identical to one of another application […] is refused » | scripts/quality/repeated-module.core.ts:16 and :27 | `const IMPORTS_ITS_APPLICATION = /^import /mu;` and `return DECLARES_DATA.test(text) && !IMPORTS_ITS_APPLICATION.test(text);`. The pattern matches every import, a package's included. Failing case, run in a scratch repository: `apps/borsouvertures/site/src/coach/coach-wording.core.ts`, a table marked `core-lookup-table` whose only import is `import type { ParseKeys } from 'i18next';`, copied byte for byte to `apps/ninth/site/src/coach-wording.core.ts` and staged. The check prints `no added file repeats another application's` and exits 0. The reason the dantotsu gives for the exemption, « the same words name another file there », does not hold for a package. Introduced: this branch. Fix size: one line, plus a test case | FAIL (blocking) |
| A02 | Behaviour 11 | Last Loop's site starts the same reporting as Archipel's | apps/last-loop-lepin/site/src/observability/error-reporting.setup.ts:1 | `import { startErrorReporting } from '@borso/shared/observability/browser-reporting';`, called with `app: 'last-loop-lepin'`. `initSentry` and its helpers are deleted, and nothing imports them | PASS |
| A03 | Behaviour 11 | Before anything else on the page | apps/last-loop-lepin/site/src/main.tsx:1 | `import './observability/error-reporting.setup';` is the first line. It was a call after every import | PASS |
| A04 | Behaviour 11 | What it reports and what it hides do not change | packages/shared/observability/browser/error-reporting.adapter.ts:34 | Probe: the old `initSentry` and the new setup file run on the same variables, with `Sentry.init` recorded. On production, on a preview with its own API host, and without an address, the arguments are equal once `initialScope.attributes` is taken out. The one other difference is a missing or unknown stage, which used to report as `unknown` and now stays silent. `deploy.yml:134` and `preview.yml:155` always set the stage | PASS |
| A05 | Behaviour 11 | Its page loads carry the application's name | packages/shared/observability/browser/error-reporting.adapter.ts:33 | `initialScope: { tags: { app }, attributes: { app } },`. The same probe reads `"attributes":{"app":"last-loop-lepin"}` | PASS |
| A06 | Behaviour 1 and the ADR | The two OAuth modules live in one file each | packages/shared/oauth/redirect-uri.core.ts, packages/shared/crypto/token-hash.utils.ts | Git reports both as `similarity index 100%` renames from Mois des darons. The copies of Pragma, read in the diff, hold the same code. Both applications import `@borso/shared/oauth/redirect-uri` and `@borso/shared/crypto/token-hash`, and `check-shared-package-admission.ts` exits 0 | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A07, a copy passes when the same change deletes a file like it | `b73124455` scripts/quality/check-repeated-modules.ts:24, `listAddedPaths('--find-renames=100%')`. Replayed: git reports `R098 apps/talos/api/old.ts apps/ninth/api/x.ts`, and the check names `apps/ninth/api/x.ts` and exits 1, staged and with `--added-since=main` | PASS |
| R02 | A11, a silent or misnamed site passes the registration gate | `b73124455`, `93386ab81` scripts/gates/app-registration.gate.ts:63 and :85. Both cases replanted in this tree: line 1 of Skull King's `main.tsx` removed, and Banana Rush tagged `pragma` in its adapter. Each prints `18 read, 17 hold` and exits 1. The clean tree prints `18 read, 18 hold` | PASS |
| R03 | B01, `covering-tests.md` names a missing test file, so the pull request cannot open | `2e835b618` deletes `scripts/pr/covering-tests.core.ts` and states the property dropped. `check-feature-records.ts origin/main HEAD --opening` no longer refuses on this table. It still exits 1, on failing reports and missing visual reports only. The file itself is unchanged, see Notes | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist, 10: "a test name states the behaviour and the condition" | scripts/quality/repeated-module.core.test.ts read in full | `it('A file copied from the API of an application to its site', () => {` at scripts/quality/repeated-module.core.test.ts:59 gives the condition and not the outcome, which is a refusal. Introduced: this branch. Fix size: one line, and the row of the dantotsu that quotes it | FAIL (non-blocking) |
| B02 | Standards checklist, 14: "a new check on the commit answers *Earning the run*" | `.husky/pre-commit` | The line now says 18 of the last 100 commits, 1 refused. Measured again: 18 of the last 100 commits of `origin/main` add such a file | PASS |
| B03 | Standards checklist, the other `reviewer` bullets | Read in full: the Last Loop setup file, `sentry.ts`, `main.tsx`, `environment.ts`, `api-base.utils.ts`, the two moved modules, `repeated-module.core.ts`, `branch-paths.adapter.ts`, `app-registration.gate.ts`. In Pragma's and Mois des darons's other files only import lines change | Names, suffixes and comments follow the bullets. The setup file matches the blueprint `start-site-error-reporting`, and the text of `observability-adapter` no longer describes the deleted start | PASS |
| B04 | Type assertions limited to `as const` and `as unknown`, no `any` | `grep -nw any` and `grep -nE "\bas [A-Z]"` on the changed files of this spec and `scripts/gates/` | Matches only in prose, a test string and `import * as Sentry` | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | the applications, core, and the root tooling | `scripts/pre-push-passed.sh 4ea5ca4fc2f40a0d3e0918384de1032ed9f1c628` prints `tests-last-loop-lepin tests-mois-des-darons tests-pragma tests-talos tooling` among others, with `tests-shared`, `oxlint`, `knip` and each typecheck | 0 | PASS |
| C02 | @borso/shared | `pnpm --filter @borso/shared exec vitest run --coverage --reporter=verbose` (42 files, 411 tests, 100% coverage, `redirect-uri.core.test.ts` and `token-hash.utils.test.ts` among them) | 0 | PASS |
| C03 | @borso-app/mois-des-darons | `pnpm --filter @borso-app/mois-des-darons run test:e2e --changed 4ea5ca4fc2f40a0d3e0918384de1032ed9f1c628 --reporter=verbose` (23 files, 220 tests) | 0 | PASS |
| C04 | @borso-app/pragma | same command (73 files, 1,193 tests) | 0 | PASS |
| C05 | @borso-app/talos | same command (1 file, 2 tests, `agent-changes-failure.test.ts`) | 0 | PASS |
| C06 | root tooling | `pnpm exec vitest run scripts/quality/check-repeated-modules.test.ts scripts/quality/repeated-module.core.test.ts scripts/gates scripts/pr/feature-records.core.test.ts --reporter=verbose` (17 files, 426 tests) | 0 | PASS |
| C07 | the gates on the whole tree | `pnpm exec tsx scripts/gates/run.ts`, no refusal, exit 0. `check-repeated-modules.ts --added-since=origin/main` exits 0 | 0 | PASS |
| C08 | @borso-app/last-loop-lepin, e2e | not run: no `api/` or `domain/` file changed in this range | - | PASS |
| C09 | Every `*.utils.ts` has its test | A loop over the tracked `*.utils.ts` of `apps/` and `packages/shared` finds none without its sibling test | 0 | PASS |

The lockfile moves only for the two Stryker patches, a development tool. No application's runtime dependency moved, so no core suite was run whole for it.

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 7. A copy beside a deleted file that looks like it is refused | `refuses a copy when the same change deletes a file that looks like it` at scripts/quality/check-repeated-modules.test.ts:70, staged and with `--added-since=main`, `expect(status).toBe(1)` at :84 | PASS |
| D02 | 7. A copied table of values is refused | `refuses, though it is a table of data, the repeated file …` in scripts/quality/repeated-module.core.test.ts, on `export const LIMITS = { a: 1 };`, which imports nothing. No test copies a table that imports from a package. That case is A01, and its fix brings the test | PASS |
| D03 | 10. A silent site is refused, even when it imports the reporting for something else | `'a site that imports the reporting for something else and never starts it'` at scripts/gates/planted-defects.test.ts:101, `names: NEVER_STARTS`, held by `expect(refusals.join('\n')).toContain(names)` | PASS |
| D04 | 10. A misnamed site is refused, even when its test holds the right name | `'a site reporting as another app, whose test holds the right name'` at scripts/gates/planted-defects.test.ts:108, same assertion | PASS |
| D05 | 11. Last Loop's reporting starts before anything else | `starts its error reporting before the rest of the application loads` in apps/last-loop-lepin/site/src/main.test.tsx, `expect(loaded).toEqual(['error reporting', 'fitted text', 'application'])`. Red probe: with the import moved last, it fails | PASS |
| D06 | 11. What it reports and what it hides do not change | The settings: packages/shared/observability/browser/error-reporting.adapter.test.ts:33 to :43 and `keeps the one-time token of a reset link out of everything it sends` at error-reporting.sent-events.test.ts:51. The values Last Loop hands over are **structural:** without `dsn`, `stage` or `apiBase` the typecheck fails with TS2741, and with a variable no workflow sets the gate `frontend-env-vars` exits 1. Both were probed | PASS |
| D07 | 11. Its page loads carry its name | `sends the page load, with the application it opened` at error-reporting.sent-events.test.ts:44, `toContain('"app":{"value":"an-app"')`. The name itself is held by the registration gate: planted as `pragma` in Last Loop, it exits 1 | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | The four changed `*.service.ts` and `*.repository.ts`, in Mois des darons and Pragma | Does the diff write to a database? | Only their import of `hashTokenHex` changes. `git diff -U0` over `apps/*/api` and `packages/shared`, tests aside, holds no added or removed `insert(`, `delete(`, `onConflict` or `transaction(`. The one `update(` is `createHash('sha256').update(token)`, in Pragma's deleted copy | PASS |
| E02 | Module-level state | Per-process state | The files of this spec add no `let`, `Map` or `Set` at module level in an API | PASS |

## Blocking findings

- A01 — A copied table of values passes the repeated-modules check as soon as it has any import, one from a package included. The spec says it is refused.

## Non-blocking findings

- B01 — One test title gives the case and not the outcome.

## Notes

- Round 1's non-blocking A12, B02 and B03 are fixed too: the spec names `WideEventReporting`, the commit check states its two counts, and the Talos test asserts the statement.
- A table that imports a file of its own application, such as `error-codes.core.ts`, also passes. The dantotsu says why and the spec does not. Should behaviour 7 name this exemption?
- `validation/covering-tests.md` still sends behaviours 2 and 10 to `scripts/check-app-registration.test.ts`, which does not exist. Nothing reads the table any more. Should it be deleted with the check that read it?

## Verdict: FAIL
