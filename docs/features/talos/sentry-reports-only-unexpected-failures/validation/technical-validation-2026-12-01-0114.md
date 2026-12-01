# Technical validation — Sentry reports only talos's unexpected failures

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: absent
- Branch: claude/nice-shannon-srccaw
- Base: 9be65899ed1150b97130829db8c35424b22f9e0e
- Run at: 2026-12-01T01:17:34Z
- Round: 1
- Reviewed: 1dedd893e5891fa58d7a8c30f909e169ada10593
- Touched workspaces: @borso-app/talos, root `knip.json`

The spec is in the short form (Who it is for, Evidence, Behaviour, Out of scope). Categories A and D are built from its three *Behaviour* bullets and its *Proof* paragraph, and the files are taken from the diff. The two *Out of scope* bullets (other full-stack apps, resolving the existing Sentry issues) are deferrals and get no row. 0 use cases routed to /visual-validation; out of scope for this report.

HEAD moved to `7f791ffe` during the review. `git diff --name-only 1dedd893 HEAD` prints only `docs/kaizen/claude/nice-shannon-srccaw.md`, so the tests and probes run in the working tree stand for the reviewed SHA. No merge commit lies between base and HEAD (`git rev-list --merges` prints nothing).

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A00 | Plan | plan absent; files taken from the diff | — | `docs/features/talos/sentry-reports-only-unexpected-failures/` holds only `spec/` | UNVERIFIABLE (non-blocking) |
| A01 | Behaviour 3 | One function, `isReportableFailure` in `error-response.core.ts`, decides | apps/talos/api/src/helpers/errors/error-response.core.ts:43-45 | `export function isReportableFailure(failure: unknown): boolean {` / `return selectErrorResponse(failure).status === UNEXPECTED_FAILURE_STATUS;` | PASS |
| A02 | Behaviour 3 | It decides the `app.ts` reporter | apps/talos/api/src/app.ts:45-46 | `const isWorthReporting = isReportableFailure(failure);` / `if (isWorthReporting) await reportUnhandledError(failure);` | PASS |
| A03 | Behaviour 3 | It decides the Hono integration reporter | apps/talos/api/src/helpers/observability/error-reporting.adapter.ts:117 | `Sentry.honoIntegration({ shouldHandleError: isReportableFailure }),` | PASS |
| A04 | Behaviour 1, Evidence | The default `Hono` integration, whose `defaultShouldHandleError` lets every `TalosError` through, no longer runs | error-reporting.adapter.ts:64, 115 | `const REPLACED_INTEGRATION_NAMES: ReadonlySet<string> = new Set(['NodeFetch', 'Hono']);` / `...defaults.filter((integration) => !REPLACED_INTEGRATION_NAMES.has(integration.name)),`. The real integration is named `Hono` (`INTEGRATION_NAME = "Hono"` in `@sentry/server-utils/build/cjs/integrations/hono/honoIntegration.js`) | PASS |
| A05 | Behaviour 1 | A named refusal or a client error (4xx, or 502/503 from a `TalosError`) is not reportable | error-response.core.ts:18-29, talos-error.types.ts:1 | `isTalosError(failure)` → `status: definition.status`; `clientFailureSchema` 400–499 → `invalid-input`; `export type TalosErrorStatus = 400 \| 401 \| 403 \| 404 \| 409 \| 429 \| 502 \| 503;` has no 500 | PASS |
| A06 | Behaviour 2 | A failure answered 500 still reaches Sentry | app.ts:45-46, error-reporting.adapter.ts:117 | `selectErrorResponse` falls back to `status: UNEXPECTED_FAILURE_STATUS` (error-response.core.ts:36-39), so `isReportableFailure` is true and both reporters capture | PASS |
| A07 | Behaviour 2 | … once | app.ts:46, `@sentry/core` 11.12.0 `build/cjs/client.js:119` | Hono's `compose.js` sets `context.error = err` and calls `onError(err, context)` with the same `Error` object. `reportUnhandledError` captures it first, then the integration's `captureContextError` calls `captureException(context.error)`, which `if (misc.checkOrSetAlreadyCaught(exception)) { … return eventId; }` drops through the `__sentry_captured__` mark | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the five changed files under `apps/talos/api/src` | exit 0, no diagnostic | PASS |
| B02 | knip clean (`knip.json` changed) | `pnpm exec knip` | exit 0, no issue and no hint printed | PASS |
| B03 | No abbreviations / 1-letter locals, function names describe the result | read the diff | `isReportableFailure`, `REPLACED_INTEGRATION_NAMES`, `isWorthReporting`, `shouldHandleError`; none found | PASS |
| B04 | Magic numbers and strings are named constants | read the diff | `500` stays behind `UNEXPECTED_FAILURE_STATUS` (error-response.core.ts:4); the integration names sit in `REPLACED_INTEGRATION_NAMES` | PASS |
| B05 | No type assertion beyond `as const` / `as unknown`, no `any` | `grep -nP '\bany\b\|\bas (?!const\|unknown)'` on the changed files | only prose in test names and `expect.any(Function)`; none found | PASS |
| B06 | `noUncheckedIndexedAccess` honoured | read the diff | `sentry.honoIntegration.mock.calls[0]?.[0].shouldHandleError` and `shouldHandleError?.(…)` (error-reporting.adapter.test.ts:135-137) | PASS |
| B07 | `useEffect` is a smell | `grep -nE '\buseEffect\('` on changed files | none found (API-only diff) | PASS |
| B08 | Standards checklist: "`reviewer` checks that a boolean name is not negated" (01-naming) | read in full | `isReportableFailure` (error-response.core.ts:43), `isWorthReporting` (app.ts:45) are positive | PASS |
| B09 | Standards checklist: "`reviewer` checks the half of the verb table … that a `build…`, `project…` or `select…` returns what its verb says" (01-naming) | read in full | `selectTracedIntegrations` (error-reporting.adapter.ts:107) still returns the chosen integration list, now with the replacement Hono integration | PASS |
| B10 | Standards checklist: "`reviewer` checks that a comment documents something the code cannot say" (01-naming) | read in full | the diff adds no comment | PASS |
| B11 | Standards checklist: "`reviewer` checks that a file name says what the file holds" / ".core.ts vs .utils.ts" (01-naming, 02-purity) | read in full | no file added or renamed; `isReportableFailure` is a talos failure rule and sits in the existing `error-response.core.ts` | PASS |
| B12 | Standards checklist: "`reviewer` checks that a test name states the behaviour and the condition" (10-testing) | read in full | `it('flags the answer to a failure no refusal names, which is the one worth reporting', …)` at apps/talos/api/src/helpers/errors/error-response.core.test.ts:51. The function now takes the failure, not an answer, so "the answer to" no longer describes what the test calls. Introduced: this branch (the signature change made the name stale); Fix size: one line | FAIL (non-blocking) |
| B13 | Standards checklist: "`reviewer` checks that a definition in a `VOCABULARY.md` and a rule in an `INVARIANTS.md` are still true" (01-naming) | `find apps/talos -name INVARIANTS.md`; grep `VOCABULARY.md` | no `INVARIANTS.md` under `api/src/helpers/` and none changed; no vocabulary entry for reporting or unexpected failure | PASS |
| B14 | Blueprint `api-composition-root-with-one-error-translation` ("The error handler delegates the whole decision to a pure function") | read app.ts:44-49 | `isReportableFailure(failure)` and `selectErrorResponse(failure)` are both pure core functions; the `if` at app.ts:46 is pre-existing | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/talos | `pnpm --filter @borso-app/talos exec vitest run --project core --changed $(git rev-parse 9be65899…) --coverage --reporter=verbose` | 0; 6 files, 50 tests, including `api/src/helpers/errors/error-response.core.test.ts` and `api/src/helpers/observability/error-reporting.adapter.test.ts` | PASS |
| C02 | @borso-app/talos | `pnpm --filter @borso-app/talos run test:e2e --changed $(git rev-parse 9be65899…) --reporter=verbose` | 0; 32 files, 225 tests, including `api/src/app.test.ts` | PASS |
| C03 | @borso-app/talos | `scripts/mutate-changed.sh $(git rev-parse 9be65899…) apps/talos` (gated: `error-response.core.ts`, `error-reporting.adapter.ts`) | 0; 70 mutants killed, 0 survived, score 100.00 | PASS |
| C04 | @borso-app/talos | every `*.utils.ts` has a sibling `*.utils.test.ts` | 10 `*.utils.ts`, none missing | PASS |
| C05 | lockfile | `pnpm-lock.yaml` and the catalog unchanged | not in `git diff --name-status` | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | Behaviour 1: a named refusal (`TalosError`, 4xx) is not reported by the `app.ts` reporter | `it.each([new TalosError('todo-not-found'), { status: 400 }])('leaves a named or client refusal unflagged: %o', …)` at apps/talos/api/src/helpers/errors/error-response.core.test.ts:55; fails at `expect(isReportableFailure(failure)).toBe(false);` (:58) | PASS |
| D02 | Behaviour 1: a framework client error (numeric 4xx `status`) is not reported | same `it.each` row `{ status: 400 }` at error-response.core.test.ts:55, assertion :58 | PASS |
| D03 | Behaviour 1: a named refusal is not reported by the Hono integration | `it('replaces the default Hono integration with one that reports only an unexpected failure', …)` at apps/talos/api/src/helpers/observability/error-reporting.adapter.test.ts:132; fails at `expect(shouldHandleError?.(new TalosError('invalid-agent-token'))).toBe(false);` (:137) | PASS |
| D04 | Behaviour 1: the default Hono integration is removed rather than kept beside the replacement | `selectTracedIntegrations` test at error-reporting.adapter.test.ts:114-126 passes `{ name: 'Hono' }` among the defaults and expects exactly `['Http', 'Aws', 'NodeFetch', 'Hono']`, one `Hono` | PASS |
| D05 | Behaviour 1: a 502 or 503 a `TalosError` names is not reported | **structural:** `export type TalosErrorStatus = 400 \| 401 \| 403 \| 404 \| 409 \| 429 \| 502 \| 503;` (apps/talos/api/src/helpers/errors/talos-error.types.ts:1) leaves no `TalosError` able to answer 500, and `isReportableFailure` tests only `=== UNEXPECTED_FAILURE_STATUS` (error-response.core.ts:44) | PASS |
| D06 | Behaviour 2: a failure answered 500 reaches Sentry | `it('flags the answer to a failure no refusal names, …')` at error-response.core.test.ts:51, fails at `expect(isReportableFailure(new Error('boom'))).toBe(true);` (:52); and adapter test :132, fails at `expect(shouldHandleError?.(new Error('boom'))).toBe(true);` (:136) | PASS |
| D07 | Behaviour 2: … once | **structural:** both reporters receive the same `Error` object (`context.error = err; res = await onError(err, context);` in hono 4.13.18 `dist/cjs/compose.js`), and `@sentry/core` 11.12.0 `client.js:119` drops a second `captureException` of an object already marked `__sentry_captured__` | PASS |
| D08 | Behaviour 3: one function decides both reporters | **structural:** app.ts:45 `isReportableFailure(failure)` and error-reporting.adapter.ts:117 `shouldHandleError: isReportableFailure` pass the same import from `../errors/error-response.core` | PASS |
| D09 | Proof: in a bundle built with `sentryOrchestrionPlugin`, a `TalosError` is not sent and a plain `Error` is | No test in the repository bundles the handler; the unit tests mock `@sentry/aws-serverless` (error-reporting.adapter.test.ts:47). The spec records it as a one-off probe | UNVERIFIABLE |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | Database writes | Check-then-write | `git diff 9be65899…HEAD -- '*.service.ts' '*.repository.ts' '*.controller.ts'` is empty; the diff writes to no table | PASS |
| E02 | `REPLACED_INTEGRATION_NAMES` (error-reporting.adapter.ts:64) | Per-process state | `const REPLACED_INTEGRATION_NAMES: ReadonlySet<string> = new Set(['NodeFetch', 'Hono']);` is a read-only constant, never written after load, so two Lambda instances hold the same value | PASS |

## Blocking findings

- none

## Non-blocking findings

- B12 — the test name at error-response.core.test.ts:51 still says "flags the answer to a failure" while `isReportableFailure` now takes the failure itself.

## Notes

- A00 is UNVERIFIABLE because the feature has no `plan/plan.md`; the files were taken from the diff.
- D09 is UNVERIFIABLE because the spec's bundled-probe proof is not kept as a test, and no repository test runs the real Sentry Hono integration. The structural rows D05 and D07 rest on reading the installed `@sentry/server-utils`, `@sentry/core` 11.12.0 and hono 4.13.18. Should a Sentry upgrade that renames the integration or drops the `__sentry_captured__` dedupe be caught by a test rather than by the operator's issue list?
- The wiring at app.ts:45-46 (`if (isWorthReporting) await reportUnhandledError(failure)`) is pre-existing and no test drives `createApp` through a throwing route to assert it reports a 500 and skips a refusal. Should it have one, given the decision function and the Hono replacement are each tested on their own?
- The `knip.json` change (commit `1dedd893`, CSS added to each app's knip project, six `tailwindcss` exemptions and a duplicate `check-settings.ts` entry removed) is not named by the spec, so the spec is incomplete for it. `pnpm exec knip` exits 0 with no hint, and `.husky/pre-commit:326` runs `node scripts/hooks/check-settings.ts`, which backs the commit's claim that the entry was a duplicate.

## Verdict: PASS_EXCEPT_UNVERIFIABLE
