# Technical validation — One description of a failure for the seven APIs, after the merge of main

- Spec: `../spec/spec.md` does not exist on the branch. The contract used is [`docs/standards/04-backend-architecture.md`](../../../../standards/04-backend-architecture.md) (*One wide event per unit of work*), as in [the report of 07:47](technical-validation-2026-12-23-0747.md), plus the message of merge commit `b1211e6be` and the three checks the brief asks for
- Plan: none, by the brief
- Branch: `claude/serene-ptolemy-trx06m`
- Base: 05c4f8df1620ff7bdda3ca8597c278b548485712
- Run at: 2026-12-23T12:25:00Z
- Round: 1
- Reviewed: b1211e6be3b062c6fcc93ee507cd383bb762d0ea
- Touched workspaces: `@borso/shared`, `@borso-app/{archipel,banana-rush,borsouvertures,last-loop-lepin,pragma,skull-king,talos}`, and the root tooling (`scripts/`)

Scope, by the brief: `packages/shared/observability`, `apps/*/api`, `docs/standards/04-backend-architecture.md`, `docs/adr` and `scripts`. The sites are reviewed apart.

Four merges of main sit above the base. In this scope, the only commit of the branch that is not a merge is `50de1b184`. The rest is what main brought (the Archipel bots, the password reset of last-loop-lepin, the hooks) and how the conflicts were settled. I read `50de1b184` and the conflict resolutions in full, by comparing each merge with the automatic merge of its two parents. The code main brought unchanged was linted and tested here, and read only for its write paths.

0 use cases of this scope routed to `/visual-validation`. "Probe" means a temporary test or edit, run and then removed.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A00 | `spec_path` | The spec of the brief | none | `docs/features/meta/screens-fit/` holds only `validation/` | UNVERIFIABLE |
| A01 | Merge message | "The description of a failure lives once in packages/shared/observability" | packages/shared/observability/thrown-value.core.ts:31 | The seven `wide-event.core.ts` no longer define `describeThrownValue`, `listKnownTexts` or `buildFailureFields`, and import `buildFailureFields`. `failed-query-report.core.ts` and the six copies of `database-span.core.ts` are gone. `check-shared-package-admission.ts` exits 0 | PASS |
| A02 | 04, "The error keeps its class, its code and its stack frames, never its message" | No event of any app holds a message | thrown-value.core.ts:33 | `type: thrown.name, code: selectCode(thrown) ?? selectCode(thrown.cause), failedQuery: …, stack: selectStackFrames(thrown)`. Probe in each of the seven apps through `runInWideEvent`, with an address in eight thrown values (failed query, driver error, both wrapped, six causes deep, `AggregateError`, text, `JSON.parse` error, plain error): the address is in no event | PASS |
| A03 | 04, "`error.failed_query` holds the statement of a failed query and the driver's facts, never a parameter" | Same | packages/shared/observability/failed-query.core.ts:33 | `` `${describeDriverError(error.cause)}, in: ${error.query}` ``. The facts are code, table, column, constraint and routine. The only `sql.raw` of a served statement inserts a constant (page-titles.repository.ts:22), and the free SQL of talos does not go through Drizzle | PASS |
| A04 | Brief, "no personal value reaches Sentry from any app" | The exception of a failed query | failed-query.core.ts:57, and `beforeSend` in each `error-reporting.adapter.ts` | `exception: { values: [{ ...reported, type: FAILED_QUERY_TYPE, value: description }] }`. Same probe with the real SDK and a recording transport: clean in the seven apps for a failed query, a driver error and both wrapped | PASS |
| A05 | Brief, "no personal value reaches Sentry from any app" | The rest of the Sentry event | apps/archipel/api/src/helpers/observability/error-reporting.adapter.ts:44 | `Sentry.init` keeps the console breadcrumbs, and `redactFailedQuery` returns `...event` with them. **Failing case:** `POST /api/accounts/sign-up` with `ada@example.test` and nickname `Ada` while the insert into `auth_user` fails. Better Auth prints the `DrizzleQueryError` with `console.error`, then throws an `APIError`. The app answers 500, and the Sentry event holds, in `breadcrumbs[0].data.arguments`, `params: 45eb5adc-…,Ada,false,…,ada@example.test,false`. The wide event is clean. Probed end to end with a check constraint on `auth_user`. Talos sets `maxBreadcrumbs: 0`, the other six do not. Introduced: pre-existing on both sides of the merge; Fix size: one line per app, or one file in `redactFailedQuery` | FAIL (blocking) |
| A06 | Brief, callers still send what they sent | `describeThrownValue`, `listKnownTexts` | the eight callers in pragma, last-loop-lepin and talos | Against the branch before the merge, only the import changed: `git diff 0f6f3f95e HEAD` shows no other line in them. pragma `push.notify_failure_*`, `mcp.failure_*`, `spotify.failure*`, `realtime.broadcast_failure*`; last-loop-lepin `push.notify_failure_*`; talos `routine.fire_failure`; `parameter_store.failure_types` in both. Main's `*_failure_message(s)` fields are gone, as the rule of the branch asks | PASS |
| A07 | Brief, callers still send what they sent | `buildFailureFields` | `wide-event.core.ts:119` and `wide-event.adapter.ts` of each app | Same fields as before the merge, plus `error.failed_query` in the six apps that did not have it | PASS |
| A08 | 04, "A text the client typed stays out until it matched a known value" | `50de1b184` keeps an unknown edition out | apps/last-loop-lepin/api/src/edition/edition.service.ts:110 and waiver.service.ts:29 | `if (edition === null) throw …` now comes before `addWideEventFields({ 'edition.slug': edition.slug, … })`. The two follow routes log no slug | PASS |
| A09 | Same sentence | Two organiser routes still log it | apps/last-loop-lepin/api/src/runner/runner.service.ts:79 and media/media.service.ts:20 | `addWideEventFields({ 'edition.slug': runner.editionSlug });` after an insert that never looks for the edition. **Failing case:** with no edition stored, `POST /api/admin/runners` with `editionSlug: 'ada-lovelace'` answers 201 and its event holds `"edition.slug":"ada-lovelace"`. `POST /api/admin/media/presign` answers 200 with the same field. Both probed. Only an organiser reaches them, and the slug admits no email. Introduced: this branch; Fix size: one line each | FAIL (non-blocking) |
| A10 | ADR-2026-11-11T1318, ADR-2026-11-12T0008 | The two records say what the code does | docs/adr/2026-11-11T1318-…md:48 | `error.type`, `error.code`, `error.failed_query`, `error.stack` … "without its message, which can quote what a person typed" | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` over the 150 changed code files of `packages/`, `apps/*/api`, `apps/*/domain` and `scripts/` | exit 0, no output | PASS |
| B02 | No type assertion, no `any` | the type-aware lint above, and a full read of the files of the merge | none. `tsc --noEmit` exits 0 in the seven apps and in `packages/shared` | PASS |
| B03 | Standards checklist, `reviewer` bullets | `packages/shared/observability`, the conflict resolutions and `50de1b184`, read in full | No finding beyond A05 and A09 | PASS |

## C. Tests pass

`<base>` is 05c4f8df1620ff7bdda3ca8597c278b548485712. Every Vitest run had `--reporter=verbose --maxWorkers=1`.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | `@borso/shared` | `pnpm --filter @borso/shared exec vitest run --coverage` | 0: 199 tests, 34 of them in `observability/` | PASS |
| C02 | the seven apps | `pnpm --filter @borso-app/<app> run test:core --changed <base> --coverage` | 0 for all: archipel 2254, banana-rush 77, borsouvertures 2545, last-loop-lepin 480, pragma 970, skull-king 88, talos 294 | PASS |
| C03 | the seven apps | `pnpm --filter @borso-app/<app> run test:e2e --changed <base>` | 0 for all: 151, 61, 46, 411, 625, 82 and 291 in the same order | PASS |
| C04 | root tooling | `pnpm exec vitest run --changed <base>`, then `scripts/hooks/checks` and `scripts/check-stylesheet-contents.test.ts` | 0: 133, 621 and 7 tests | PASS |
| C05 | `packages/shared`, `scripts` | `scripts/mutate-changed.sh <base>` on the gated files of the merge | 100 for `observability/` (136 mutants), `account-handling/` and the two hook files | PASS |
| C06 | the seven apps, `wide-event.core.ts` | `scripts/mutate-changed.sh <base> <gated files of the merge>` | 1. One mutant survives in each app: `return true ? text : undefined;` in place of `typeof text === 'string' ? text : undefined` (line 65, line 67 in pragma). The merge deleted the assertion that killed it, `describeThrownValue(Object.assign(new Error('odd'), { code: 12 })).code`, from the seven files, and the shared copy tests only its own `selectCode`. Before the merge pragma's file scored 100 (run on `0f6f3f95e`). These files differ from main, so CI mutates them. **Failing case:** `selectRefusalReason({ code: true }, undefined)` must answer `undefined`; with the mutant it answers `true`, and no test sees it (probed in archipel). Fix size: one assertion in each of seven tests | FAIL (blocking) |
| C07 | pragma, `error-reporting.adapter.ts` | same run, repeated alone | 1. 14 mutants survive, all on module constants (`PRIVATE_DATA_COLLECTION`, `UNREPORTED_SPANS` and others). Main scores 100 on this file (run on `a4751597a`), and the branch already had the 14 before this merge (run on `0f6f3f95e`). The file equals main's, so the pull request does not mutate it, but `full-suite.yml` mutates everything on main after the merge and would go red. The test does hold the values: `userInfo: true` written by hand turns it red. Stryker now runs these mutants where it skipped them on main | FAIL (blocking) |
| C08 | `*.utils.ts` siblings | touched workspaces | the merge adds no `*.utils.ts` | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | An error keeps its class and frames, never its message | *names an error after its class and keeps its stack frames, never its message*, packages/shared/observability/thrown-value.core.test.ts:28: `stack: FRAME` | PASS |
| D02 | A message that quotes a value, or is shaped like a frame, leaves nothing | *keeps the frames of the code and nothing of %s*, thrown-value.core.test.ts:61: `stack: REPOSITORY_FRAMES` | PASS |
| D03 | A failed query gives its statement and no value | *carries the statement of a failed query, and none of its values*, thrown-value.core.test.ts:110: `'error.failed_query': 'Error code=23505, in: select $1'` | PASS |
| D04 | A thrown value that is not an error leaves no text | *describes a thrown value that is not an error by that fact alone, never its text*, thrown-value.core.test.ts:46: `type: 'NonErrorThrown'` | PASS |
| D05 | Sentry's exception of a failed query | *reports one exception with the frames of the failed query, and drops its cause*, failed-query.core.test.ts:79: `values: [{ type: 'FailedQuery', value: …, stacktrace }]` | PASS |
| D06 | Each app wires that redaction | `beforeSend: redactFailedQuery` in the `error-reporting.adapter.test.ts` of six apps, and for talos *sends a failed query with neither its parameters nor the request that carried them*, :93 | PASS |
| D07 | A database span drops the driver's message | *drops the driver message of a failed query, which can quote a parameter, and keeps its code*, database-span.core.test.ts:58 | PASS |
| D08 | No personal value reaches Sentry when an Archipel sign-up fails in the database | (none found). `password-reset-failure.test.ts` does it for last-loop-lepin only | FAIL (blocking), same defect as A05 |
| D09 | No test of either side was lost, titles | Every test title of the branch before the merge is still in the tree. Main's titles that are gone describe the dropped behaviour (message in the event, `describeFailedQueryStack`), and each has a counterpart under the rule of the branch | PASS |
| D10 | No test of either side was lost, protection | The assertion on a code that is not text no longer protects `selectText` in the seven apps | FAIL (blocking), same defect as C06 |
| D11 | An unknown edition stays out of the event | *keeps an edition the client typed out of the event when it matches none*, registration-facts.service.test.ts:72: `not.toContain('ada-lovelace')`, and *keep the edition and the runner the client typed out of the event*, notifications.controller.test.ts:237 | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | `createRunner` (last-loop-lepin, runner.service.ts:62) | Check-then-write | Only the log line moved. Held by the primary key: `onConflictDoNothing({ target: [runnersTable.editionSlug, runnersTable.slug] })`, runner.repository.ts:23 | PASS |
| E02 | `acceptWaiver`, `followRunner`, `unfollowRunner` (last-loop-lepin) | Check-then-write | Only log lines moved or went. The writes did not change | PASS |
| E03 | `countAttempt` (last-loop-lepin, password-account.repository.ts), from main | Check-then-write | One statement, `insert … onConflictDoUpdate … returning attemptCount`. Test: *lets at most 5 of 6 requests for one email sent at once leave*, password-reset.service.test.ts:181 | PASS |
| E04 | `chooseNewPassword` (last-loop-lepin, password-reset.service.ts), from main | Check-then-write | The link is spent by `delete … returning` in the transaction that writes the password. Tests: *changes the password once out of two resets sent at once with one link*, :274, and with two links, :332 | PASS |
| E05 | `returnToGuest` (archipel), removed by main | Lost write | No caller is left, and the type check passes | PASS |
| E06 | Module state added by the diff | Per-process state | The grep over `apps/*/api` and `packages` finds one line, a constant of a test file | PASS |

## Blocking findings

- A05, D08 — the email and nickname of an Archipel sign-up that fails in the database reach Sentry, in a console breadcrumb printed by Better Auth.
- C06, D10 — the merge removed the assertion that killed one mutant of `wide-event.core.ts`, so the mutation gate fails in the seven apps.
- C07 — 14 mutants of pragma's `error-reporting.adapter.ts` survive on the branch and not on main, so the full suite of main would go red after the merge.

## Non-blocking findings

- A09 — two organiser routes of last-loop-lepin still log an edition slug that matched no edition.

## Notes

- A00: the brief names a spec that is not on the branch. The rows rest on standard 04 and on the brief.
- The Better Auth line of A05 also goes to stderr, so to the log group, beside the clean event. `maxBreadcrumbs: 0` closes Sentry and not that line. Should the shared Better Auth options carry a logger that prints no error?
- I probed the same failure on the Google sign-in of last-loop-lepin, for the user, account and session tables, and on Archipel's sign-up credential and reset request. All were clean. I did not probe skull-king and pragma, which also keep breadcrumbs.
- `redactFailedQuery` sends every other error with its message, and a test says so on purpose. The probe confirms that a plain error, a `JSON.parse` error or an `AggregateError` quoting an address reaches Sentry whole. I found no request that produces one with a personal value. Is the rule of the event meant to hold for Sentry too?
- The five callers that swallow an error in pragma and last-loop-lepin log its class, code and frames, but not `failedQuery`. Main gave the statement there, inside the message. Is losing it intended?
- `docs/dantotsus/the-fix-that-reached-one-api-of-seven.md` proves its gate with a test title the merge renamed. The current one is *describes a failed query by the code of its driver and its frames, with no parameter*.
- C07: why Stryker now runs those constants is not established. The branch's new tests import the module afresh inside a test, which would explain it (inferred).

## Verdict: FAIL
