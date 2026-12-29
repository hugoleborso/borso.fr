# Technical validation — One logging for every application

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1)
- Branch: claude/quirky-darwin-wbesov
- Base: 58dec01fcf8205155ccf5836c61ff30b431e70f3
- Run at: 2026-12-29T20:31:00Z
- Round: 1
- Reviewed: 4ea5ca4fc2f40a0d3e0918384de1032ed9f1c628
- Touched workspaces: @borso/shared, @borso-app/archipel, @borso-app/banana-rush, @borso-app/borsouvertures, @borso-app/last-loop-lepin, @borso-app/mois-des-darons, @borso-app/pragma, @borso-app/skull-king, @borso-app/talos, the root tooling (`scripts/`)

The branch carries other specs. This report reads only what this spec covers, which is commit `4ea5ca4fc`, compared with its parent `76c418258`. The test runs use the base above, so they cover more than the feature.
0 use cases routed to /visual-validation. The spec says no screen changes, and the browser claims are held by tests on the real SDK.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Behaviour 1 | The event, its middleware, the tracing, the route name and the allowed origin live in one file each, and every API that needs them runs them | packages/shared/observability/wide-event.adapter.ts:36, wide-event.middleware.ts, request-tracing.middleware.ts, route-name.core.ts, packages/shared/http/allowed-origin.core.ts | The eight `wide-event.setup.ts` import `buildWideEventRun`, `buildWideEventRecording` and `buildRequestTracing` from `@borso/shared/observability/*`. The per-application copies are deleted. `selectAllowedOrigin` is imported by the three APIs that had it | PASS |
| A02 | Behaviour 2 | Each API names itself `<application>-api` | apps/*/api/src/helpers/observability/wide-event.setup.ts | `serviceName: 'archipel-api'`, and the matching name in the seven others (all eight read) | PASS |
| A03 | Behaviour 3 | The same event before and after, on the eight APIs | packages/shared/observability/wide-event.core.ts, wide-event.adapter.ts | Each old copy was diffed against the shared file. The differences are the name, now `service.name`, `request.parent_id`, `isFailedAnswer`, and the injected Sentry functions. The stage and the release still come from `STAGE` and `SENTRY_RELEASE`, Pragma's included | PASS |
| A04 | Behaviour 4 | A nested request names its parent, and no other event has the field | packages/shared/observability/wide-event.adapter.ts:40 | `const parentRequestId = selectRequestId(openScopes.getStore()?.fields ?? {});`. The only nested request in the eight APIs is `app.fetch(request, environment)` at apps/pragma/api/src/app.ts:137 | PASS |
| A05 | Behaviour 5 | An application can count an answer as a failed call | packages/shared/observability/wide-event.adapter.ts | `hasFailed = isFailedAnswer?.(answer) === true;`, used at apps/mois-des-darons/api/src/notifications/notifications.service.ts:110 | PASS |
| A06 | Behaviour 6 | A failed query on Talos writes its statement and the driver's code, and none of its values | packages/shared/observability/thrown-value.core.ts, failed-query.core.ts | ``return `${describeDriverError(error.cause)}, in: ${error.query}`;`` reads the statement and never `params` | PASS |
| A07 | Behaviour 7 | A new application file with a function, identical to one of another application, is refused at the commit and in CI | scripts/branch-paths.adapter.ts:41 | `const ADDED_FILES = ['--diff-filter=A', '--find-renames'];`. Failing case, run in a scratch repository: `apps/pragma/api/x.ts` exists. One commit deletes `apps/talos/api/old.ts`, which differs by one line, and adds `apps/ninth/api/x.ts`, byte for byte Pragma's. Git reports `R071 apps/talos/api/old.ts apps/ninth/api/x.ts`, so the new file is no longer an addition. The gate prints `no added file repeats another application's` and exits 0, staged and with `--added-since=main`. `--find-renames=100%` lists the file as added in the same repository | FAIL (blocking) |
| A08 | Behaviour 7 | `--list` prints the copies that exist, read from the files | scripts/quality/check-repeated-modules.ts:21 | `if (process.argv.includes(LIST_FLAG))`. Run on this tree, it prints the remaining copies, such as `modal-dialog.adapter.ts` in three applications | PASS |
| A09 | Behaviour 8 | An error and a page load on Archipel's site reach Sentry tagged `app: archipel` | apps/archipel/site/src/main.tsx:1, apps/archipel/site/src/observability/error-reporting.setup.ts:9 | `import './observability/error-reporting.setup';` comes first, and `app: 'archipel'` goes to `initialScope: { tags: { app }, attributes: { app } }` (packages/shared/observability/browser/error-reporting.adapter.ts:33). A preview API on another host accepts the trace headers: `CORS_ALLOWED_REQUEST_HEADERS` holds `sentry-trace` and `baggage` (infra/cdk/src/constructs/lambda-api.ts:46) | PASS |
| A10 | Behaviour 9 | The token of a reset link never leaves | packages/shared/observability/browser/error-reporting.adapter.ts:16 | `urlQueryParams: false`. The link is `/account?reset=<token>`. A probe on the real SDK also navigated away from that address and back before a second error: the token was in none of the 3 bodies sent | PASS |
| A11 | Behaviour 10 | A site that never starts its reporting, or whose events carry another name, is refused at the commit and in CI | scripts/gates/app-registration.gate.ts:19 and :76 | Two failing cases, both planted in this tree and both answered `[app-registration] 18 read, 18 hold`, exit 0. (1) Remove line 1 of `apps/skull-king/site/src/main.tsx`, `import './observability/error-reporting.setup';`. The site never starts Sentry, and the gate passes because `STARTS_REPORTING` also matches line 7, `import { TracedRoutes } from './observability/error-reporting.adapter';`. Skull King is the application Archipel was scaffolded from, so this is the original defect. (2) Set the tag of `apps/banana-rush/site/src/observability/error-reporting.adapter.ts` to `app: 'pragma'`. The gate passes because `reporting` joins every file of the folder, and `error-reporting.adapter.test.ts` still says `app: 'banana-rush'`. The dantotsu `archipels-site-sent-no-event-to-sentry.md` also lists « the call that starts the SDK removed » as passing | FAIL (blocking) |
| A12 | Data shape | `interface WideEventService { serviceName; recordOnSpan }` | packages/shared/observability/wide-event.adapter.ts:26 | `export interface WideEventReporting {`. The two fields match, the name does not. Introduced: this branch. Fix size: one line | FAIL (non-blocking) |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | A covering-tests table names tests that exist (`scripts/pr/covering-tests.core.ts`) | `pnpm exec tsx scripts/pr/check-feature-records.ts origin/main HEAD --opening` | `covering-tests.md says "refuses an API that kept the name of the app it was copied from" in scripts/check-app-registration.test.ts holds "2. each API names itself", and that file holds no such title.` The same refusal comes for the row of behaviour 10. That test file does not exist on the branch. The planted defects are in `scripts/gates/planted-defects.test.ts`, under other titles. The pull request cannot open on this. Introduced: this branch. Fix size: two lines of `covering-tests.md` | FAIL (blocking) |
| B02 | Standards checklist, 14: "a new check on the commit answers *Earning the run*" | `.husky/pre-commit` read | `queue_node_check repeated-modules '^A apps/.*\.(ts\|tsx\|js\|jsx)$'` at .husky/pre-commit:267 has no "Earning the run" line, and neither the ADR nor the dantotsu gives the two counts. The checks beside it carry theirs. Introduced: this branch. Fix size: one line | FAIL (non-blocking) |
| B03 | Standards checklist, 10: "a test name states the behaviour and the condition" | apps/talos/api/src/agent/agent-changes-failure.test.ts read in full | The title says « writes … the statement and the driver code ». The assertions check `code=42P01` and the absent values, and none checks the statement. Introduced: this branch. Fix size: one line | FAIL (non-blocking) |
| B04 | Standards checklist, the other `reviewer` bullets | The new and moved source files read in full: `packages/shared/observability/**`, `packages/shared/http/allowed-origin.core.ts`, the eight `wide-event.setup.ts`, both site `error-reporting.setup.ts`, `scripts/quality/*repeated-module*`, `scripts/branch-paths.adapter.ts`, `app-registration.gate.ts`. In the other API files the diff was filtered for lines that are not imports, and none was left outside the tests | Names, comments, the `.core.ts` and `.adapter.ts` choice and the wide-event fields follow the bullets. The blueprints `setup-app-observability` and `start-site-error-reporting` match their followers | PASS |
| B05 | Type assertions limited to `as const` and `as unknown`, no `any` | `grep -nw any` and `grep -E "\bas [A-Z]"` on the new files | Matches only in test titles, prose, `expect.any` and `import * as Sentry` | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | the eight applications with an API, core | `scripts/pre-push-passed.sh 58dec01fcf8205155ccf5836c61ff30b431e70f3` prints `tests-archipel tests-banana-rush tests-borsouvertures tests-last-loop-lepin tests-mois-des-darons tests-pragma tests-skull-king tests-talos` | 0 | PASS |
| C02 | @borso/shared | `pnpm --filter @borso/shared exec vitest run --changed 58dec01fcf8205155ccf5836c61ff30b431e70f3 --coverage --reporter=verbose` (9 files, 97 tests, 100% coverage) | 0 | PASS |
| C03 | @borso-app/mois-des-darons, whose resolved dependencies moved | `pnpm --filter @borso-app/mois-des-darons run test:core --coverage` (224 files, 1,840 tests) | 0 | PASS |
| C04 | @borso-app/talos | `pnpm --filter @borso-app/talos run test:e2e --changed 58dec01fcf8205155ccf5836c61ff30b431e70f3 --reporter=verbose` (37 files, 307 tests, `agent-changes-failure.test.ts` among them) | 0 | PASS |
| C05 | @borso-app/pragma | same command (76 files, 1,199 tests) | 0 | PASS |
| C06 | @borso-app/last-loop-lepin | same command (40 files, 472 tests) | 0 | PASS |
| C07 | @borso-app/mois-des-darons | same command (26 files, 227 tests) | 0 | PASS |
| C08 | @borso-app/archipel | same command (14 files, 155 tests) | 0 | PASS |
| C09 | @borso-app/skull-king | same command (5 files, 74 tests) | 0 | PASS |
| C10 | @borso-app/borsouvertures | same command (6 files, 29 tests) | 0 | PASS |
| C11 | @borso-app/banana-rush | same command (4 files, 53 tests) | 0 | PASS |
| C12 | root tooling | `pnpm exec vitest run scripts/quality/check-repeated-modules.test.ts scripts/quality/repeated-module.core.test.ts scripts/gates/app-registration.gate.test.ts scripts/gates/planted-defects.test.ts --reporter=verbose` (4 files, 123 tests) | 0 | PASS |
| C13 | Every `*.utils.ts` has its test | `find` over `apps/` and `packages/shared` for a `*.utils.ts` with no sibling `*.utils.test.ts` prints nothing | 0 | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 1. One file for a correction | **structural:** `pnpm exec tsx scripts/quality/check-shared-package-admission.ts` prints `every module of packages/shared is imported by 2 apps or more`, and the copies are deleted (A01) | PASS |
| D02 | 2. Each API names itself | `'app-registration' names 'an API that kept the name of the app it was copied from'` at scripts/gates/planted-defects.test.ts:83, `names: 'demo signs its events with another name'` | PASS |
| D03 | 3. The same event as before | `writes one line holding the opening fields, the added ones and the outcome, then sets them on the span` at packages/shared/observability/wide-event.adapter.test.ts:48, `toStrictEqual([expectedEvent])`. `writes one event per request…` at wide-event.middleware.test.ts:49. That the values are those of each old copy is **structural**, by the diffs of A03 | PASS |
| D04 | 4. A nested request names its parent | `names the request an event was opened inside as its parent, and no parent for any other` at wide-event.adapter.test.ts:101, `toMatchObject({ 'request.id': 'read', 'request.parent_id': 'batch' })` | PASS |
| D05 | 4. Any other event has no such field | same test, `expect(batch).not.toHaveProperty('request.parent_id')` | PASS |
| D06 | 5. An answer counted as a failed call | `counts an answer that says it failed as a failure, and still answers it` at wide-event.adapter.test.ts:238, `{ 'push_service.calls': 3, 'push_service.failures': 1 }` | PASS |
| D07 | 6. A failed query writes its statement and the driver's code | The code: apps/talos/api/src/agent/agent-changes-failure.test.ts, `expect(record).toContain('code=42P01')`. The statement: `carries the statement of a failed query, and none of its values` at packages/shared/observability/thrown-value.core.test.ts:110, `'error.failed_query': 'Error code=23505, in: select $1'` | PASS |
| D08 | 6. None of its values reaches the logs or Sentry | agent-changes-failure.test.ts, `for (const said of [BATCH_KEY, RUN_SUMMARY, NOTE, 'params:']) expect(record).not.toContain(said)`, on both the logs and what the real SDK sent | PASS |
| D09 | 7. A copied file is refused at the commit | `refuses a staged file copied from another application, and names it` in scripts/quality/check-repeated-modules.test.ts, `expect(status).toBe(1)`. It plants no deletion beside the copy, which is the case of A07 | PASS |
| D10 | 7. Refused in CI | `refuses a committed copy when the pull request names its base`, same file, `expect(check('--added-since=main').status).toBe(1)` | PASS |
| D11 | 7. A copy of `packages/shared` is refused | `refuses an added file that repeats a module of packages/shared` in scripts/quality/repeated-module.core.test.ts, `toEqual([{ path: COPY, heldBy: [SHARED] }])` | PASS |
| D12 | 7. `--list` prints the copies | `lists the copies that exist, and refuses none of them` in check-repeated-modules.test.ts, ``toBe(`${COPY} ${HELD}\n`)`` | PASS |
| D13 | 8. A browser error reaches Sentry with its application | `sends an error nobody caught, with the application it broke in` in packages/shared/observability/browser/error-reporting.sent-events.test.ts, `toContain('"app":"an-app"')` | PASS |
| D14 | 8. A page load reaches Sentry with its application | `sends the page load, with the application it opened`, same file, `toContain('"app":{"value":"an-app"')`. Red probe: without `attributes: { app }` it fails | PASS |
| D15 | 8. Only on a stage that has a Sentry address | `stays off when the project address is %s` in browser/error-reporting.core.test.ts, `toBeUndefined()` | PASS |
| D16 | 9. The token never leaves | `keeps the one-time token of a reset link out of everything it sends`, sent-events test, `not.toContain(ONE_TIME_TOKEN)`. Red probe: with `urlQueryParams: true` it fails | PASS |
| D17 | 10. A silent site is refused | `'a site that never starts its reporting'` in scripts/gates/planted-defects.test.ts. Its `main.tsx` imports nothing from `./observability/`, so it does not reach case (1) of A11 | PASS |
| D18 | 10. A site under another name is refused | `'a site that reports under the name of the app it was copied from'` at planted-defects.test.ts:95. Its folder holds no test file, so it does not reach case (2) of A11 | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | Every changed `*.service.ts`, `*.repository.ts` and `*.controller.ts` | Does the diff write to a database? | No changed line holds `insert(`, `update(`, `delete(`, `onConflict` or `transaction(`: 0 matches in `git diff -U0 76c418258 HEAD` on those files. They change their imports only | PASS |
| E02 | `openScopes`, packages/shared/observability/wide-event.adapter.ts | Per-process state | `new AsyncLocalStorage<WideEventScope>()` holds one scope per asynchronous context, so two requests at once never share an event. It is the mechanism each copy already had | PASS |
| E03 | `let isColdStart` in `buildWideEventRun`, wide-event.adapter.ts:38 | Per-process state | It describes the Lambda instance, so one value per instance is what the field means | PASS |

## Blocking findings

- A07 — A copied application file passes the repeated-modules check, at the commit and in CI, when the same change deletes a file that looks like it.
- A11 — The registration gate passes a site that never starts its error reporting when `main.tsx` imports anything else from `./observability/`, as Skull King's does. It also passes a site tagged with another application's name when a test file of the folder holds the right one.
- B01 — `covering-tests.md` names a test file that does not exist, for behaviours 2 and 10, so `check-feature-records.ts --opening` refuses the branch.

## Non-blocking findings

- A12 — The spec names the type `WideEventService`, and the code `WideEventReporting`.
- B02 — The new commit check does not state its two "Earning the run" counts.
- B03 — The Talos test says it checks the statement, and asserts only the driver code.

## Notes

- The spec is silent on two exemptions the check has: a file at the root of an application, which the ADR states, and extensions other than `.ts`, `.tsx`, `.js` and `.jsx`. Should behaviour 7 name them?
- `docs/dantotsus/archipels-site-sent-no-event-to-sentry.md` quotes the gate as `[check-app-registration]`. It prints `[app-registration]` since the gates moved to one runner.
- `check-feature-records.ts --opening` also refuses the tables of `plain-invariants` and `strict-invariants`. They belong to other specs of the branch, so they are not graded here.

## Verdict: FAIL
